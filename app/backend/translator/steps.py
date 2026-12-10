# Reads the model solutions and writes, for every question, a step-by-step walk through its SQL in the
# order the database runs it (FROM and JOIN, WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, LIMIT),
# in plain words. Named steps (WITH) and the two sides of a UNION come first, each with their own steps.
# Input (stdin): {"questions": [{id, solution, mode}]}
# Output (stdout): {question_id: [{"tag": "FROM", "sql": "...", "text": "...", "depth": 0}, ...]}
import json
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pylib'))
import sqlglot              # noqa: E402
from sqlglot import exp     # noqa: E402

AGG = {'count': 'counts', 'sum': 'adds up', 'avg': 'averages', 'min': 'takes the smallest', 'max': 'takes the largest',
       'group_concat': 'joins into one text', 'stddev': 'measures the spread of', 'variance': 'measures the spread of'}


def sql(node, limit=220):
    s = node.sql(dialect='mysql', pretty=False) if isinstance(node, exp.Expression) else str(node)
    s = re.sub(r'\s+', ' ', s)
    return s if len(s) <= limit else s[:limit - 3] + '...'


def code(node, limit=90):
    return '`' + sql(node, limit) + '`'


def name_of(t):
    """`orders` or `orders (as o)` for a table, or a description of a derived table."""
    if isinstance(t, exp.Table):
        full = '.'.join(p for p in (t.args.get('db') and t.args['db'].name, t.name) if p)
        return f'`{full}`' + (f' (called `{t.alias}`)' if t.alias and t.alias != t.name else '')
    if isinstance(t, exp.Subquery):
        return f'the result of the inner query (called `{t.alias}`)' if t.alias else 'the result of the inner query'
    if isinstance(t, exp.Unnest) or isinstance(t, exp.Lateral):
        return code(t)
    return code(t)


def cond_words(c):
    """A plain-words reading of one condition."""
    if isinstance(c, exp.Paren):
        return cond_words(c.this)
    if isinstance(c, exp.Or):
        parts = []
        stack = [c]
        while stack:
            x = stack.pop()
            if isinstance(x, exp.Or):
                stack += [x.right, x.left]
            else:
                parts.append(cond_words(x))
        return 'either ' + ', or '.join(parts)
    if isinstance(c, exp.And):
        return cond_words(c.left) + ' and ' + cond_words(c.right)
    if isinstance(c, exp.Not):
        inner = c.this
        if isinstance(inner, exp.In):
            return f'{code(inner.this)} is none of {", ".join(sql(v) for v in inner.expressions)}' if inner.expressions else f'{code(inner.this)} is not in the inner query\'s list'
        if isinstance(inner, exp.Exists):
            return 'no matching row exists in the inner query (`NOT EXISTS`)'
        if isinstance(inner, exp.Like):
            return f'{code(inner.this)} does not match the pattern {sql(inner.expression)}'
        if isinstance(inner, exp.Between):
            return f'{code(inner.this)} is outside {sql(inner.args["low"])} to {sql(inner.args["high"])}'
        if isinstance(inner, exp.Is):
            return f'{code(inner.this)} has a value (is not NULL)'
        return f'it is not true that {cond_words(inner)}'
    if isinstance(c, exp.Is):
        return f'{code(c.this)} is empty (NULL)'
    if isinstance(c, exp.Between):
        return f'{code(c.this)} is between {sql(c.args["low"])} and {sql(c.args["high"])} (both ends included)'
    if isinstance(c, exp.In):
        if c.args.get('query'):
            return f'{code(c.this)} is in the list the inner query returns'
        vals = ', '.join(sql(v) for v in c.expressions)
        return f'{code(c.this)} is one of {vals}'
    if isinstance(c, exp.Like):
        pat = sql(c.expression)
        hint = ''
        p = pat.strip("'")
        if p and set(p) <= {'_', '%'}:
            n = p.count('_')
            hint = f' (at least {n} characters)' if '%' in p else f' (exactly {n} characters)'
        elif '_' in p:
            hint = ' (`_` stands for exactly one character, `%` for any number)'
        elif p.endswith('%') and not p.startswith('%'):
            hint = f' (starts with {p[:-1]!r})'
        elif p.startswith('%') and p.endswith('%'):
            hint = f' (contains {p[1:-1]!r})'
        elif p.startswith('%'):
            hint = f' (ends with {p[1:]!r})'
        return f'{code(c.this)} matches {pat}{hint}'
    if isinstance(c, exp.Exists):
        return 'a matching row exists in the inner query (`EXISTS`)'
    words = {exp.EQ: 'equals', exp.NEQ: 'is not', exp.GT: 'is more than', exp.GTE: 'is at least',
             exp.LT: 'is less than', exp.LTE: 'is at most'}
    for k, w in words.items():
        if isinstance(c, k):
            l, r = c.left, c.right
            if isinstance(r, exp.Subquery) or isinstance(l, exp.Subquery):
                return f'{code(l)} {w} the value the inner query returns'
            if isinstance(l, exp.Column) and isinstance(r, exp.Column):
                return f'{code(l)} {w} {code(r)}'
            return f'{code(l)} {w} {sql(r)}'
    return code(c)


def range_words(conds):
    """Plain words for each check; `col >= a AND col < b` on the same column reads as one range."""
    out, used = [], set()
    for i, c in enumerate(conds):
        if i in used:
            continue
        if isinstance(c, (exp.GTE, exp.GT)) and isinstance(c.left, exp.Column):
            for j in range(i + 1, len(conds)):
                d = conds[j]
                if j not in used and isinstance(d, (exp.LT, exp.LTE)) and isinstance(d.left, exp.Column) and sql(d.left) == sql(c.left):
                    lo = 'from ' + sql(c.right) + ('' if isinstance(c, exp.GTE) else ' (not included)')
                    hi = ('up to and including ' if isinstance(d, exp.LTE) else 'up to, but not including, ') + sql(d.right)
                    out.append(f'{code(c.left)} is {lo} {hi}')
                    used.add(j)
                    break
            else:
                out.append(cond_words(c))
            continue
        out.append(cond_words(c))
    return out


def split_and(c):
    if isinstance(c, exp.And):
        return split_and(c.left) + split_and(c.right)
    if isinstance(c, exp.Paren) and isinstance(c.this, exp.And):
        return split_and(c.this)
    return [c]


def has_subquery(node):
    return any(True for _ in node.find_all(exp.Subquery, exp.Exists)) or any(
        isinstance(x, exp.In) and x.args.get('query') for x in node.find_all(exp.In))


def fn_names(node):
    seen = []
    for f in node.find_all(exp.Func):
        n = (f.sql_name() if hasattr(f, 'sql_name') else f.key).upper()
        if n not in seen and n not in ('PAREN',):
            seen.append(n)
    return seen


def describe_output(e):
    """What one SELECT expression produces."""
    alias = e.alias if isinstance(e, exp.Alias) else ''
    body = e.this if isinstance(e, exp.Alias) else e
    label = f' as `{alias}`' if alias else ''
    if alias and len(sql(body)) > 70 and body.find(exp.Window) is None and body.find(exp.Case) is None:
        fns = fn_names(body)
        sub = ' with an inner query' if body.find(exp.Subquery) or body.find(exp.Exists) else ''
        return f'`{alias}`: a calculation{sub}' + (f' using {", ".join(fns[:4])}' if fns else '')
    if isinstance(body, exp.Star) or (isinstance(body, exp.Column) and isinstance(body.this, exp.Star)):
        return 'every column' if isinstance(body, exp.Star) else f'every column of `{body.table}`'
    if isinstance(body, exp.Column):
        return code(body) + label
    win = body.find(exp.Window)
    if win is not None:
        part = win.args.get('partition_by')
        order = win.args.get('order')
        fn = sql(win.this, 60)
        bits = [f'{code(body, 70)}{label}: a window function, worked out row by row without merging rows']
        if part:
            bits.append(f'restarting for every {", ".join(code(p) for p in part)}')
        if order:
            bits.append(f'in the order {sql(order, 60).replace("ORDER BY ", "")}')
        return ', '.join(bits)
    if isinstance(body, exp.Case) or body.find(exp.Case) is not None:
        return (f'`{alias}`' if alias else 'a value') + ': from `CASE`, the first `WHEN` that is true wins, otherwise `ELSE`'
    agg = body.find(exp.AggFunc)
    if agg is not None:
        fn = agg.key.lower()
        verb = AGG.get(fn, 'summarises')
        if isinstance(agg, exp.Count):
            inner = agg.this
            if isinstance(inner, exp.Star) or inner is None:
                what = 'counts the rows in the group'
            elif isinstance(inner, exp.Distinct):
                what = f'counts the different values of {", ".join(code(x) for x in inner.expressions)}'
            else:
                what = f'counts the rows where {code(inner)} is not NULL'
        else:
            what = f'{verb} {code(agg.this)}'
        extra = '' if body is agg else f', then {code(body, 70)}'
        return f'{code(body, 70)}{label}: {what}{extra}'
    if isinstance(body, exp.Subquery):
        return f'a value from an inner query{label}'
    return f'{code(body, 80)}{label}'


def select_steps(s, depth, out, name=None):
    """Steps for one SELECT, in the order MySQL runs the clauses."""
    def add(tag, node_sql, text, items=None):
        step = {'tag': tag, 'sql': node_sql, 'text': text, 'depth': depth}
        if items:
            step['items'] = items
        out.append(step)
    grew = [False]

    frm = s.args.get('from_') or s.args.get('from')
    joins = s.args.get('joins') or []
    if frm is not None:
        src = frm.this
        if isinstance(src, exp.Subquery) and isinstance(src.this, (exp.Select, exp.Union)):
            add('FROM', sql(src, 60), f'First the inner query in `FROM` runs; its result is used like a table{" called `" + src.alias + "`" if src.alias else ""}:')
            query_steps(src.this, depth + 1, out)
        else:
            add('FROM', 'FROM ' + sql(src), f'Start with every row of {name_of(src)}.')
    for j in joins:
        side = (j.side or '').upper()
        kind = (j.kind or '').upper()
        tbl = j.this
        on = j.args.get('on')
        using = j.args.get('using')
        jsql = sql(j)
        if kind == 'CROSS' or (not on and not using and side == '' and kind != 'NATURAL'):
            add('JOIN', jsql, f'Pair every row so far with every row of {name_of(tbl)} (a cross join: rows x rows).')
            continue
        how = f'where {cond_words(on)}' if on else (f'with the same {", ".join(code(u) for u in using)}' if using else 'on the columns with the same name')
        if side == 'LEFT':
            text = f'Bring in {name_of(tbl)} {how}. LEFT JOIN keeps every row from the left even when nothing matches; then the new columns are NULL.'
        elif side == 'RIGHT':
            text = f'Bring in {name_of(tbl)} {how}. RIGHT JOIN keeps every row of {name_of(tbl)}, matched or not.'
        else:
            text = f'Bring in {name_of(tbl)} {how}. An inner join keeps only rows that find a match' + ('.' if grew[0] else '; one row can match several, so the row count can grow.')
            grew[0] = True
        if isinstance(tbl, exp.Subquery):
            add('JOIN', jsql, text + ' The inner query runs first:')
            query_steps(tbl.this, depth + 1, out)
        else:
            add('JOIN', jsql, text)

    where = s.args.get('where')
    if where is not None:
        conds = split_and(where.this)
        if len(conds) == 1:
            add('WHERE', sql(where), f'Keep only the rows where {cond_words(conds[0])}. All other rows are dropped before anything is counted.')
        else:
            add('WHERE', sql(where), 'Keep only the rows that pass every check below (AND: all must be true). All other rows are dropped before anything is counted.',
                range_words(conds))
        if where.find(exp.Exists) is not None:
            add('WHERE', '', 'For each row, MySQL runs the inner query with that row\'s values and checks whether it finds anything.')
        elif has_subquery(where):
            add('WHERE', '', 'The inner query in this filter runs first and gives the value or list to compare with.')

    group = s.args.get('group')
    exprs = s.expressions
    aggs = [e for e in exprs if (e.this if isinstance(e, exp.Alias) else e).find(exp.AggFunc) is not None
            and (e.this if isinstance(e, exp.Alias) else e).find(exp.Window) is None]
    if group is not None:
        keys = ', '.join(code(g) for g in group.expressions) or code(group)
        add('GROUP BY', sql(group), f'Put the remaining rows into groups: one group for each different {keys}. From here on every group becomes one row.')
    elif aggs:
        add('GROUP BY', '', 'There is no GROUP BY, but the SELECT uses a summary such as COUNT or SUM, so all remaining rows form one group: the answer is one row.')

    having = s.args.get('having')
    if having is not None:
        conds = split_and(having.this)
        add('HAVING', sql(having), 'Keep only the groups where ' + ' and '.join(cond_words(c) for c in conds) + '. HAVING filters groups after counting; WHERE filtered rows before.')

    if exprs:
        outs = [describe_output(e) for e in exprs]
        lead = 'For each group, build one output row with these columns:' if (group is not None or aggs) else 'Build each output row with these columns:'
        simple = all(isinstance(e, exp.Column) for e in exprs)
        if simple:
            add('SELECT', 'SELECT ' + sql(exp.Tuple(expressions=exprs), 200).strip('()'), 'Keep only the columns ' + ', '.join(outs) + '.')
        else:
            add('SELECT', 'SELECT ' + sql(exp.Tuple(expressions=exprs), 200).strip('()'), lead, outs)
        for e in exprs:
            if (e.this if isinstance(e, exp.Alias) else e).find(exp.Subquery):
                add('SELECT', '', 'An inner query inside SELECT runs for each output row to fill in that value.')
                break
    if s.args.get('distinct'):
        add('DISTINCT', 'DISTINCT', 'Remove repeated rows: rows that are the same in every output column are shown once.')

    order = s.args.get('order')
    if order is not None:
        keys = []
        for o in order.expressions:
            keys.append(f'{code(o.this)} {"from high to low" if o.args.get("desc") else "from low to high"}')
        add('ORDER BY', sql(order), 'Sort the result by ' + ', then by '.join(keys) + '.' +
            (' Output names (aliases) can be used here, because SELECT has already run.' if any(isinstance(o.this, exp.Column) and not o.this.table and o.this.name in [e.alias for e in exprs if isinstance(e, exp.Alias)] for o in order.expressions) else ''))

    limit = s.args.get('limit')
    if limit is not None:
        n = sql(limit.expression if limit.expression else limit)
        off = s.args.get('offset') or limit.args.get('offset')
        add('LIMIT', sql(limit), f'Keep only the first {n} rows of the sorted result' + (f', after skipping {sql(off.expression if hasattr(off, "expression") and off.expression else off)}' if off else '') + '.')


def query_steps(q, depth, out):
    w = q.args.get('with_') or q.args.get('with')
    if w is not None:
        for cte in w.expressions:
            rec = ' It is recursive: it starts from the first part, then the part after UNION ALL runs again and again on the rows it just made, until no new rows appear.' if w.args.get('recursive') else ''
            out.append({'tag': 'WITH', 'sql': f'{cte.alias} AS (...)', 'text': f'First, build the named step `{cte.alias}`. Later parts can read it like a table.{rec}', 'depth': depth})
            query_steps(cte.this, depth + 1, out)
        if w.expressions:
            out.append({'tag': 'MAIN', 'sql': '', 'text': 'Then the main query runs, using the named steps above:', 'depth': depth})
    if isinstance(q, exp.Union) or isinstance(q, exp.Intersect) or isinstance(q, exp.Except):
        op = 'UNION' if isinstance(q, exp.Union) else q.key.upper()
        dist = q.args.get('distinct')
        out.append({'tag': op, 'sql': '', 'text': 'This query has two parts that run separately. The first part:', 'depth': depth})
        query_steps(q.left, depth + 1, out)
        out.append({'tag': op, 'sql': '', 'text': 'The second part:', 'depth': depth})
        query_steps(q.right, depth + 1, out)
        how = {'UNION': 'Stack the two results on top of each other' + (', removing repeated rows (UNION).' if dist else ', keeping every row (UNION ALL).'),
               'INTERSECT': 'Keep only rows that appear in both results.', 'EXCEPT': 'Keep rows of the first result that are not in the second.'}[op]
        out.append({'tag': op, 'sql': op + ('' if dist or op != 'UNION' else ' ALL'), 'text': how, 'depth': depth})
        order = q.args.get('order')
        if order is not None:
            out.append({'tag': 'ORDER BY', 'sql': sql(order), 'text': 'Sort the combined result.', 'depth': depth})
        limit = q.args.get('limit')
        if limit is not None:
            out.append({'tag': 'LIMIT', 'sql': sql(limit), 'text': 'Keep only the first rows of the combined result.', 'depth': depth})
        return
    if isinstance(q, exp.Subquery):
        return query_steps(q.this, depth, out)
    if isinstance(q, exp.Select):
        select_steps(q, depth, out)


def write_step(st):
    """One plain-words step for a statement that builds or changes data."""
    k = st.key.lower()
    t = st.find(exp.Table)
    tname = f'`{t.name}`' if t is not None else 'the table'
    if isinstance(st, exp.Create):
        kind = (st.args.get('kind') or 'TABLE').upper()
        if kind == 'VIEW':
            return 'CREATE VIEW', f'Save the query as a view called {tname}: a stored SELECT you can read like a table.'
        if kind == 'INDEX':
            return 'CREATE INDEX', f'Build an index on {tname}, so look-ups on its columns can skip reading the whole table.'
        if st.expression is not None:
            return 'CREATE TABLE', f'Create {tname} and fill it with the rows the SELECT returns.'
        cols = [c for c in st.find_all(exp.ColumnDef)]
        return 'CREATE TABLE', f'Create the table {tname} with {len(cols)} column{"s" if len(cols) != 1 else ""}' + (f': {", ".join("`" + c.name + "`" for c in cols[:8])}' if cols else '') + '. Keys and rules are checked on every later INSERT and UPDATE.'
    if isinstance(st, exp.Insert):
        src = st.expression
        if isinstance(src, exp.Values):
            n = len(src.expressions)
            return 'INSERT', f'Add {n} new row{"s" if n != 1 else ""} to {tname}.'
        return 'INSERT', f'Add to {tname} every row the SELECT returns.'
    if isinstance(st, exp.Update):
        sets = ', '.join(code(e, 60) for e in st.expressions)
        where = st.args.get('where')
        return 'UPDATE', f'Change {tname}: set {sets}' + (f', only in rows where {cond_words(where.this)}' if where is not None else ', in EVERY row (there is no WHERE)') + '.'
    if isinstance(st, exp.Delete):
        where = st.args.get('where')
        return 'DELETE', f'Remove rows from {tname}' + (f' where {cond_words(where.this)}' if where is not None else ': every row (there is no WHERE)') + '.'
    if isinstance(st, exp.Drop):
        return 'DROP', f'Delete {tname} completely, structure and rows.'
    if isinstance(st, exp.Alter):
        return 'ALTER', f'Change the structure of {tname}: {sql(st, 120).split(" ", 3)[-1]}.'
    if isinstance(st, exp.TruncateTable):
        return 'TRUNCATE', f'Empty {tname} in one go (faster than DELETE, and it cannot be rolled back).'
    if isinstance(st, exp.Transaction):
        return 'BEGIN', 'Start a transaction: the following changes only become permanent at COMMIT.'
    if isinstance(st, exp.Commit):
        return 'COMMIT', 'Make every change since START TRANSACTION permanent.'
    if isinstance(st, exp.Rollback):
        return 'ROLLBACK', 'Undo every change since START TRANSACTION.'
    return k.upper(), 'Run ' + code(st, 80) + '.'


def steps_for(q):
    out = []
    try:
        stmts = [s for s in sqlglot.parse(q['solution'], read='mysql') if s is not None]
    except Exception:
        return []
    if q.get('mode') == 'write' or len(stmts) > 1 or not isinstance(stmts[0], (exp.Select, exp.Union, exp.Intersect, exp.Except)):
        for st in stmts:
            if isinstance(st, (exp.Select, exp.Union)):
                out.append({'tag': 'SELECT', 'sql': sql(st, 100), 'text': 'Read the data back to check it:', 'depth': 0})
                query_steps(st, 1, out)
                continue
            tag, text = write_step(st)
            out.append({'tag': tag, 'sql': sql(st, 160), 'text': text, 'depth': 0})
            sel = st.find(exp.Select)
            if sel is not None and not isinstance(st, exp.Create) or (isinstance(st, exp.Create) and st.expression is not None):
                if sel is not None:
                    query_steps(sel, 1, out)
        return out
    query_steps(stmts[0], 0, out)
    return out


def main():
    data = json.load(sys.stdin)
    out = {}
    for q in data['questions']:
        try:
            s = steps_for(q)
        except Exception as err:   # never let one odd query stop the rest
            print(f"{q['id']}: {err}", file=sys.stderr)
            s = []
        if s:
            out[q['id']] = s
    json.dump(out, sys.stdout, indent=1)


if __name__ == '__main__':
    main()
