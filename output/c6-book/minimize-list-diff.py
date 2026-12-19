from pathlib import Path
import subprocess
path='apps/api/src/modules/classrooms/classrooms.repository.ts'
current=Path(path).read_text('utf8');original=subprocess.check_output(['git','show','HEAD:'+path],text=True,encoding='utf8')
new=current[current.index('  async listClassrooms('):current.index('  async adminClassroomPage(')]
start=original.index('  listClassrooms(');end=original.index('  async adminClassroomPage(')
Path(path).write_text(original[:start]+new+original[end:],encoding='utf8')
path='apps/api/src/modules/lesson-plans/lesson-plans.repository.ts'
current=Path(path).read_text('utf8');original=subprocess.check_output(['git','show','HEAD:'+path],text=True,encoding='utf8')
new=current[current.index('const summaryBaseSelect ='):current.index('const detailSelect =')]
start=original.index('const summarySelect =');end=original.index('const detailSelect =')
original=original[:start]+new+original[end:]
new=current[current.index('  async list('):current.index('  find(ownerId:')]
start=original.index('  list(');end=original.index('  find(ownerId:')
Path(path).write_text(original[:start]+new+original[end:],encoding='utf8')
print('Restored unrelated formatting from HEAD; kept changed list methods and summary selection')
