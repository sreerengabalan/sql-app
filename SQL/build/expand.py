"""Expands U[expr|salt] macros in master_template.sql into plain MySQL and writes ../00_master_build.sql"""
import re, pathlib
here = pathlib.Path(__file__).parent
src = (here / 'master_template.sql').read_text(encoding='utf-8')
out = re.sub(r"U\[([^\]|]+)\|(\w+)\]",
             lambda m: f"(CONV(LEFT(MD5(CONCAT({m.group(1)},'|{m.group(2)}')),8),16,10)/4294967296)", src)
assert 'U[' not in out
(here.parent / '00_master_build.sql').write_text(out, encoding='utf-8', newline='\r\n')
print('written', len(out))
