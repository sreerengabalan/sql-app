# Turns PostgreSQL or SQL Server (T-SQL) queries into MySQL, so the app can run them on its MySQL databases.
# Runs as a helper process: one JSON request per line on stdin, one JSON answer per line on stdout.
#   request:  {"id": 1, "sql": "...", "from": "postgres" | "tsql", "columns": {"table": {"column": "type"}}}
#   or {"id": 1, "sql": "<MySQL>", "from": "mysql", "to": "postgres" | "tsql"}  (a solution shown in another engine)
#   answer:   {"id": 1, "sql": "<MySQL>", "statements": ["...", ...], "notes": ["..."]}   or   {"id": 1, "error": "..."}
# Built on sqlglot (MIT licence, in ./pylib). Start it with: python -I translate.py
import json
import re
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pylib'))

import sqlglot                                   # noqa: E402
from sqlglot import exp                          # noqa: E402
from sqlglot.errors import ErrorLevel, ParseError  # noqa: E402

NAMES = {'postgres': 'PostgreSQL', 'tsql': 'SQL Server'}
INT_TYPES = {'tinyint', 'smallint', 'mediumint', 'int', 'integer', 'bigint', 'year', 'bit'}
TEXT_TYPES = {'char', 'varchar', 'text', 'tinytext', 'mediumtext', 'longtext', 'enum', 'set'}
TEXT_FUNCS = (exp.Concat, exp.Upper, exp.Lower, exp.Substring, exp.Trim, exp.Left, exp.Right,
              exp.GroupConcat, exp.TimeToStr, exp.Initcap) + tuple(
    getattr(exp, n) for n in ('Replace', 'Pad', 'Repeat', 'Reverse', 'Chr') if hasattr(exp, n))


class Types:
    """What we know about the columns of the database the query runs on."""

    def __init__(self, columns):
        self.by_table = {t.lower(): {c.lower(): ty.lower() for c, ty in cols.items()} for t, cols in (columns or {}).items()}
        self.by_name = {}
        for cols in self.by_table.values():
            for c, ty in cols.items():
                self.by_name.setdefault(c, set()).add(ty)

    def of(self, col):
        name = col.name.lower()
        table = (col.table or '').lower()
        if table in self.by_table and name in self.by_table[table]:
            return {self.by_table[table][name]}
        return self.by_name.get(name, set())


def is_int(e, types, dialect):
    """True when the expression is a whole number in the source engine (so 7 / 2 = 3 there)."""
    if isinstance(e, exp.Paren):
        return is_int(e.this, types, dialect)
    if isinstance(e, exp.Literal):
        return not e.is_string and e.this.lstrip('-').isdigit()
    if isinstance(e, exp.Column):
        found = types.of(e)
        return bool(found) and all(t in INT_TYPES for t in found)
    if isinstance(e, exp.Cast):
        return e.to.this in (exp.DataType.Type.INT, exp.DataType.Type.BIGINT, exp.DataType.Type.SMALLINT,
                             exp.DataType.Type.TINYINT, exp.DataType.Type.BIT)
    if isinstance(e, exp.Count):
        return True
    if isinstance(e, (exp.Sum, exp.Min, exp.Max, exp.Abs)):
        return is_int(e.this, types, dialect)
    if isinstance(e, (exp.Add, exp.Sub, exp.Mul, exp.Mod)):
        return is_int(e.this, types, dialect) and is_int(e.expression, types, dialect)
    if isinstance(e, exp.IntDiv):
        return True
    if isinstance(e, (exp.Length, exp.Year, exp.Month, exp.Day)) or (dialect == 'tsql' and isinstance(e, exp.Extract)):
        return True
    if isinstance(e, (exp.RowNumber, exp.Rank, exp.DenseRank)) or type(e).__name__ in ('Ntile',):
        return True
    if isinstance(e, exp.Window):
        return is_int(e.this, types, dialect)
    if isinstance(e, exp.DateDiff):   # a number of days (or months...) in every engine
        return True
    return False


DATE_TYPES = {'date', 'datetime', 'timestamp'}


def is_date(e, types):
    """True for a date: a date column, CAST(... AS DATE), CURRENT_DATE, or date arithmetic."""
    if isinstance(e, exp.Paren):
        return is_date(e.this, types)
    if isinstance(e, exp.Column):
        found = types.of(e)
        return bool(found) and all(t in DATE_TYPES for t in found)
    if isinstance(e, exp.Cast):
        return e.to.this in (exp.DataType.Type.DATE, exp.DataType.Type.DATETIME, exp.DataType.Type.TIMESTAMP)
    return isinstance(e, (exp.CurrentDate, exp.DateAdd, exp.DateSub, exp.TsOrDsToDate, exp.Date))


def is_text(e, types):
    if isinstance(e, exp.Paren):
        return is_text(e.this, types)
    if isinstance(e, exp.Literal):
        return e.is_string
    if isinstance(e, exp.Column):
        found = types.of(e)
        return bool(found) and all(t in TEXT_TYPES for t in found)
    if isinstance(e, exp.Cast):
        return e.to.is_type(*exp.DataType.TEXT_TYPES)
    if isinstance(e, TEXT_FUNCS):
        return True
    if isinstance(e, (exp.Coalesce, exp.If, exp.Case)):
        return any(is_text(x, types) for x in e.iter_expressions() if not isinstance(x, exp.Boolean))
    return False


def fix_tree(tree, src, types, notes):
    T = exp.DataType.Type

    def done(node):   # already wrapped in TRUNCATE(..., 0) by an earlier pass
        p = node.parent
        return isinstance(p, exp.Anonymous) and p.name.upper() == 'TRUNCATE' or type(p).__name__ == 'Trunc'

    def walk(node):
        if isinstance(node, exp.Concat) and any(isinstance(x, exp.Concat) for x in node.expressions):
            flat = []
            for x in node.expressions:
                flat.extend(x.expressions if isinstance(x, exp.Concat) else [x])
            return exp.Concat(expressions=flat)
        # SQL Server: 'a' + 'b' joins text; MySQL needs CONCAT
        if src == 'tsql' and isinstance(node, exp.Add) and (is_text(node.this, types) or is_text(node.expression, types)):
            parts = []
            for side in (node.this, node.expression):
                parts.extend(side.expressions if isinstance(side, exp.Concat) else [side])
            return exp.Concat(expressions=parts)
        # whole number / whole number keeps only the whole part in PostgreSQL and SQL Server
        if isinstance(node, exp.Div) and is_int(node.this, types, src) and is_int(node.expression, types, src):
            if 'int-div' not in notes:
                notes['int-div'] = (f'In {NAMES[src]} a whole number divided by a whole number drops the decimals '
                                    '(7 / 2 = 3), so the same is done here. Multiply by 1.0 to keep them.')
            return exp.IntDiv(this=node.this, expression=node.expression)
        # PostgreSQL date arithmetic: date - date is a number of days, date +/- n moves by n days
        if src == 'postgres' and isinstance(node, (exp.Sub, exp.Add)) and is_date(node.this, types):
            other = node.expression
            if isinstance(node, exp.Sub) and is_date(other, types):
                return exp.DateDiff(this=node.this, expression=other, unit=exp.var('DAY'))
            if is_int(other, types, src):
                cls = exp.DateSub if isinstance(node, exp.Sub) else exp.DateAdd
                return cls(this=node.this, expression=other, unit=exp.var('DAY'))
        # day of the week: PostgreSQL DOW is 0 (Sunday) to 6, ISODOW 1 (Monday) to 7; SQL Server weekday is 1 (Sunday) to 7
        if isinstance(node, exp.Extract) and isinstance(node.this, (exp.Var, exp.Identifier)):
            unit = node.this.name.upper()
            arg = node.expression
            if unit in ('DOW', 'DAYOFWEEK', 'WEEKDAY', 'DW'):
                f = exp.func('DAYOFWEEK', arg)
                return exp.Paren(this=exp.Sub(this=f, expression=exp.Literal.number(1))) if src == 'postgres' else f
            if unit in ('ISODOW',):
                return exp.Paren(this=exp.Add(this=exp.func('WEEKDAY', arg), expression=exp.Literal.number(1)))
            if unit in ('DOY', 'DAYOFYEAR', 'DY'):
                return exp.func('DAYOFYEAR', arg)
        # x - (INTERVAL n DAY): MySQL does not allow the brackets
        if isinstance(node, (exp.Sub, exp.Add)) and isinstance(node.expression, exp.Paren) \
                and isinstance(node.expression.this, exp.Interval):
            return type(node)(this=node.this, expression=node.expression.this)
        # INTERVAL '1 day' * n  ->  INTERVAL n DAY
        if isinstance(node, exp.Mul) and isinstance(node.this, exp.Interval) and node.this.args.get('unit') is not None:
            iv = node.this
            n = iv.this
            amount = node.expression if (isinstance(n, exp.Literal) and n.this in ('1', 1)) else exp.Mul(this=n, expression=node.expression)
            return exp.Interval(this=amount, unit=iv.args['unit'])
        # SQL Server: AVG of whole numbers is a whole number too
        if src == 'tsql' and isinstance(node, exp.Window) and isinstance(node.this, exp.Avg) and is_int(node.this.this, types, src) \
                and not done(node):
            notes.setdefault('tsql-avg', 'In SQL Server AVG of whole numbers is a whole number (the decimals are cut off), '
                                         'so the same is done here. Use AVG(col * 1.0) to keep them.')
            return exp.func('TRUNCATE', node.copy(), exp.Literal.number(0))
        if src == 'tsql' and isinstance(node, exp.Avg) and is_int(node.this, types, src) \
                and not isinstance(node.parent, exp.Window) and not done(node):
            notes.setdefault('tsql-avg', 'In SQL Server AVG of whole numbers is a whole number (the decimals are cut off), '
                                         'so the same is done here. Use AVG(col * 1.0) to keep them.')
            return exp.func('TRUNCATE', node.copy(), exp.Literal.number(0))
        # PostgreSQL: COUNT(*) FILTER (WHERE ...) -> COUNT(CASE WHEN ... THEN 1 END)
        if isinstance(node, exp.Filter) and isinstance(node.expression, exp.Where):
            agg, cond = node.this, node.expression.this
            if isinstance(agg, exp.Count) and isinstance(agg.this, exp.Star):
                return exp.Count(this=exp.Case(ifs=[exp.If(this=cond, true=exp.Literal.number(1))]))
            if isinstance(agg, exp.AggFunc) and agg.this is not None:
                agg = agg.copy()
                agg.set('this', exp.Case(ifs=[exp.If(this=cond, true=agg.this)]))
                return agg
        # CAST targets MySQL understands
        if isinstance(node, exp.Cast) and isinstance(node.to, exp.DataType):
            to = node.to
            if to.this in (T.VARCHAR, T.NVARCHAR, T.TEXT, T.NCHAR, T.CHAR, T.MEDIUMTEXT, T.LONGTEXT):
                size = [p for p in to.expressions if not (isinstance(p, exp.DataTypeParam) and str(p.this).upper() == 'MAX')]
                node.set('to', exp.DataType(this=T.CHAR, expressions=size if to.this in (T.CHAR, T.NCHAR) else []))
            elif to.this == T.DECIMAL and not to.expressions:
                prec = (38, 10) if src == 'postgres' else (18, 0)   # NUMERIC keeps every decimal; DECIMAL in SQL Server is (18,0)
                node.set('to', exp.DataType.build(f'DECIMAL({prec[0]}, {prec[1]})', dialect='mysql'))
            elif to.this in (T.BIT, T.BOOLEAN):
                node.set('to', exp.DataType(this=T.BIGINT))   # written as SIGNED for MySQL
            elif to.this in (T.FLOAT, T.DOUBLE):
                node.set('to', exp.DataType(this=T.DOUBLE))
        # IDENTITY(1,1) / GENERATED ... AS IDENTITY -> AUTO_INCREMENT
        if isinstance(node, exp.GeneratedAsIdentityColumnConstraint):
            return exp.AutoIncrementColumnConstraint()
        # dbo.table / public.table: there are no such schemas here, the table name is enough
        if isinstance(node, exp.Table) and (node.db or '').lower() in ('dbo', 'public') and not node.catalog:
            node.set('db', None)
        return node

    for _ in range(6):   # again until nothing changes: a + b + c is (a + b) + c
        before = tree.sql()
        tree = tree.transform(walk)
        if tree.sql() == before:
            break
    # SQL Server: UPDATE t SET ... FROM t JOIN u ON ...  (the FROM repeats the table being changed)
    if isinstance(tree, exp.Update) and src == 'tsql':
        key = 'from_' if 'from_' in tree.args else 'from'
        frm = tree.args.get(key)
        target = tree.this
        if frm is not None and isinstance(frm.this, exp.Table) and isinstance(target, exp.Table) \
                and frm.this.name.lower() == target.name.lower():
            for j in frm.this.args.get('joins') or []:
                target.append('joins', j)
            if frm.this.alias:
                target.set('alias', frm.this.args.get('alias'))
            tree.set(key, None)
    mark_recursive(tree)
    return tree


def mark_recursive(tree):
    """SQL Server has no RECURSIVE keyword; MySQL needs it when a CTE reads itself."""
    for w in tree.find_all(exp.With):
        for cte in w.expressions:
            name = cte.alias_or_name.lower()
            if any(t.name.lower() == name for t in cte.this.find_all(exp.Table)):
                w.set('recursive', True)


def from_mysql(req):
    """A MySQL query (a model solution) written for another engine, to show the learner.
    MySQL's / always keeps decimals and so does its AVG; in the other engines whole numbers would not."""
    to = req.get('to')
    if to not in NAMES:
        return {'error': 'Unknown SQL engine.'}
    types = Types(req.get('columns'))
    sql = re.sub(r'/\*\s*Write your MySQL query statement below\s*\*/\s*', '', req.get('sql') or '', flags=re.I)
    one = exp.Literal.number('1.0')

    def keep_decimals(node):
        if isinstance(node, exp.Div) and is_int(node.this, types, 'mysql') and is_int(node.expression, types, 'mysql'):
            return exp.Div(this=exp.Mul(this=node.this, expression=one.copy()), expression=node.expression)
        if to == 'tsql' and isinstance(node, exp.Avg) and is_int(node.this, types, 'mysql'):
            return exp.Avg(this=exp.Mul(this=node.this, expression=one.copy()))
        return node
    try:
        out = []
        for t in sqlglot.parse(sql, read='mysql'):
            if t is not None:
                out.append(t.transform(keep_decimals).sql(dialect=to, pretty=True))
    except Exception as e:
        return {'error': f'Could not translate ({type(e).__name__}).'}
    return {'sql': ';\n\n'.join(out) + ';'}


def translate(req):
    src = req.get('from')
    if src == 'mysql':
        return from_mysql(req)
    if src not in NAMES:
        return {'error': 'Unknown SQL engine.'}
    sql = req.get('sql') or ''
    types = Types(req.get('columns'))
    try:
        trees = [t for t in sqlglot.parse(sql, read=src) if t is not None]
    except ParseError as e:
        msg = e.errors[0] if e.errors else {}
        where = f" (line {msg.get('line')}, near \"{msg.get('highlight')}\")" if msg.get('line') else ''
        return {'error': f'This is not valid {NAMES[src]} SQL{where}. Check the spelling and the commas around there.'}
    if not trees:
        return {'error': 'Write a query first.'}
    notes = {}
    out = []
    for t in trees:
        if isinstance(t, exp.Command):   # something the translator does not understand: pass it on as written
            out.append(t.sql(dialect='mysql'))
            continue
        t = fix_tree(t, src, types, notes)
        g = sqlglot.Dialect.get_or_raise('mysql').generator(unsupported_level=ErrorLevel.IGNORE, pretty=True)
        out.append(g.generate(t))
        for m in g.unsupported_messages:
            if 'TRY_CAST' in m:
                continue
            notes.setdefault(m, 'MySQL cannot do this: ' + m)
    if any(' WITH TIES' in s for s in out):
        return {'error': 'TOP ... WITH TIES has no MySQL version. Use RANK() or DENSE_RANK() and keep the rows with rank <= n.'}
    return {'statements': out, 'sql': ';\n\n'.join(out), 'notes': list(notes.values())}


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except ValueError:
            continue
        try:
            ans = translate(req)
        except Exception as e:   # never let one odd query stop the helper
            ans = {'error': f'Could not translate this query ({type(e).__name__}: {e}).'}
        ans['id'] = req.get('id')
        sys.stdout.write(json.dumps(ans) + '\n')
        sys.stdout.flush()


if __name__ == '__main__':
    main()
