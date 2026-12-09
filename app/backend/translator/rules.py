# Reads the model solutions and writes, for every question, the business rules its answer depends on:
# the time period (and which date column), the rows that are kept or left out, and the sort order.
# Input (stdin): {"questions": [{id, db, solution, ordered, mode}], "columns": {db: {table: [col, ...]}}}
# Output (stdout): {question_id: [{"kind": "period"|"keep"|"drop"|"sort", "text": "..."}]}
import datetime
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pylib'))
import sqlglot              # noqa: E402
from sqlglot import exp     # noqa: E402

FILTER_PARENTS = (exp.Where, exp.Having, exp.Join)
STOP = (exp.Case, exp.If, exp.Select, exp.Window)


def in_filter(node):
    """True when the condition filters rows (WHERE / HAVING / JOIN ON), not when it only shapes a value."""
    p = node.parent
    while p is not None:
        if isinstance(p, FILTER_PARENTS):
            return True
        if isinstance(p, STOP):
            return False
        p = p.parent
    return False


def tables_in_scope(select):
    """The real tables this SELECT reads directly (not those inside its CTEs or subqueries)."""
    ctes = {c.alias_or_name.lower() for c in select.find_all(exp.CTE)}
    root = select
    while root.parent is not None:
        root = root.parent
    ctes |= {c.alias_or_name.lower() for c in root.find_all(exp.CTE)}
    sources = []
    frm = select.args.get('from') or select.args.get('from_')
    if frm is not None:
        sources.append(frm.this)
    sources += [j.this for j in select.args.get('joins') or []]
    out = {}
    for t in sources:
        if isinstance(t, exp.Table) and t.name.lower() not in ctes:
            out[(t.alias_or_name or '').lower()] = t.name.lower()
            out[t.name.lower()] = t.name.lower()
    return out


def resolve(col, columns, scope):
    """table.column for a real column of the database, else None (aliases, computed values)."""
    name = col.name.lower()
    if col.table:
        t = scope.get(col.table.lower())
        return f'{t}.{name}' if t and name in columns.get(t, ()) else None
    owners = [t for t in set(scope.values()) if name in columns.get(t, ())]
    return f'{owners[0]}.{name}' if len(owners) == 1 else None


def lit(e):
    if isinstance(e, exp.Neg) and isinstance(e.this, exp.Literal):
        return '-' + e.this.this, False
    if isinstance(e, exp.Literal):
        return e.this, e.is_string
    if isinstance(e, (exp.Boolean,)):
        return ('TRUE' if e.this else 'FALSE'), False
    return None


def show(v, is_str):
    return f"'{v}'" if is_str else v


def as_date(v):
    try:
        return datetime.date.fromisoformat(v[:10])
    except ValueError:
        return None


def rules_for(q, columns):
    try:
        tree = sqlglot.parse_one(q['solution'].strip().rstrip(';'), read='mysql')
    except Exception:
        return []
    cols = columns.get(q['db'], {})
    found, periods = [], {}

    def add(kind, text):
        if not any(r['text'] == text for r in found):
            found.append({'kind': kind, 'text': text})

    for node in tree.find_all(exp.EQ, exp.NEQ, exp.GT, exp.GTE, exp.LT, exp.LTE, exp.In, exp.Between, exp.Like):
        if not in_filter(node) or node.find_ancestor(exp.Or) is not None:
            continue
        sel = node.find_ancestor(exp.Select)
        scope = tables_in_scope(sel) if sel else {}
        used = [t.name.lower() for t in sel.find_all(exp.Table)] if sel else []   # a table read twice: a self-join
        left = node.this
        year_of = None
        if isinstance(left, exp.Year) and isinstance(left.this, exp.Column):
            year_of, left = left.this, None
        if left is not None and not isinstance(left, exp.Column):
            continue
        col = resolve(year_of or left, cols, scope)
        if not col or used.count(col.split('.')[0]) > 1:
            continue
        cname = col.split('.')[1]
        if isinstance(node, exp.Between):
            a, b = lit(node.args['low']), lit(node.args['high'])
            if a and b:
                if as_date(a[0]) and as_date(b[0]):
                    periods.setdefault(col, {})['from'] = as_date(a[0])
                    periods[col]['to'] = as_date(b[0])
                elif a[1] and b[1]:
                    add('keep', f'{col} between {show(*a)} and {show(*b)}')
            continue
        if isinstance(node, exp.In):
            vals = [lit(x) for x in node.expressions]
            if not vals or any(v is None for v in vals) or not all(v[1] for v in vals):
                continue
            txt = ', '.join(show(*v) for v in vals)
            neg = isinstance(node.parent, exp.Not)
            add('drop' if neg else 'keep', f'{col} {"not " if neg else ""}in ({txt})' if len(vals) > 1 else
                f'{col} {"<>" if neg else "="} {txt}')
            continue
        v = lit(node.expression)
        if v is None:
            continue
        if year_of is not None:
            if isinstance(node, exp.EQ):
                periods.setdefault(col, {})['year'] = v[0]
            continue
        d = as_date(v[0]) if v[1] else None
        if d:
            p = periods.setdefault(col, {})
            if isinstance(node, exp.GTE): p['from'] = d
            elif isinstance(node, exp.GT): p['from'] = d + datetime.timedelta(days=1)
            elif isinstance(node, exp.LT): p['to'] = d - datetime.timedelta(days=1)
            elif isinstance(node, exp.LTE): p['to'] = d
            elif isinstance(node, exp.EQ): p['from'] = p['to'] = d
            continue
        if not (v[1] or cname.startswith(('is_', 'has_')) or cname in ('active', 'banned', 'winner', 'free_shipping')):
            continue
        if isinstance(node, exp.Like):
            neg = isinstance(node.parent, exp.Not)
            add('drop' if neg else 'keep', f'{col} {"NOT " if neg else ""}LIKE {show(*v)}')
            continue
        op = {exp.EQ: '=', exp.NEQ: '<>', exp.GT: '>', exp.GTE: '>=', exp.LT: '<', exp.LTE: '<='}[type(node)]
        if op == '<>':
            add('drop', f'{col} = {show(*v)}')
        else:
            add('keep', f'{col} {op} {show(*v)}')

    for col, p in periods.items():
        if 'year' in p:
            add('period', f'{col} in {p["year"]}')
        elif 'from' in p and 'to' in p:
            a, b = p['from'], p['to']
            if a.month == 1 and a.day == 1 and b.month == 12 and b.day == 31 and a.year == b.year:
                add('period', f'{col} in {a.year} (from {a} to {b})')
            elif a == b:
                add('period', f'{col} on {a}')
            else:
                add('period', f'{col} from {a} to {b} (both days included)')
        elif 'from' in p:
            add('period', f'{col} on or after {p["from"]}')
        elif 'to' in p:
            add('period', f'{col} on or before {p["to"]}')

    if q.get('ordered') and isinstance(tree, (exp.Select, exp.Union)) and tree.args.get('order'):
        names = {(e.alias_or_name or '').lower() for e in tree.selects} if isinstance(tree, exp.Select) else set()
        parts = []
        for o in tree.args['order'].expressions:
            e = o.this
            desc = bool(o.args.get('desc'))
            if isinstance(e, exp.Column) and e.name.lower() in names:
                parts.append(f'{e.name} {"descending" if desc else "ascending"}')
            elif isinstance(e, exp.Literal) and not e.is_string and isinstance(tree, exp.Select):
                i = int(e.this) - 1
                if 0 <= i < len(tree.selects) and not isinstance(tree.selects[i], exp.Star):
                    parts.append(f'{tree.selects[i].alias_or_name} {"descending" if desc else "ascending"}')
                else:
                    parts = None
                    break
            else:
                parts = None   # an expression: the question's own words describe it
                break
        if parts:
            add('sort', ', then '.join(parts))
    order = {'period': 0, 'keep': 1, 'drop': 2, 'sort': 3}
    return sorted(found, key=lambda r: order[r['kind']])


def mentioned(rule, words):
    vals = [v.strip("'%").lower() for v in __import__('re').findall(r"'[^']*'", rule)]
    return bool(vals) and all(v in words for v in vals)


def main():
    data = json.load(sys.stdin)
    out = {}
    for q in data['questions']:
        if q.get('mode') == 'write':
            continue
        r = rules_for(q, data['columns'])
        if q.get('track') not in ('general', 'company'):
            words = q.get('text', '').lower()
            r = [x for x in r if x['kind'] in ('period', 'sort') or not mentioned(x['text'], words)]
        if r:
            out[q['id']] = r
    json.dump(out, sys.stdout, indent=1)


if __name__ == '__main__':
    main()
