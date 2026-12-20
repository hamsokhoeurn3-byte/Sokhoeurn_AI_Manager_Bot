from pathlib import Path
import py_compile
for p in Path('team_manager').glob('*.py'):
    py_compile.compile(str(p), doraise=True)
print('Python syntax check passed.')
