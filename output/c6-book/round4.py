from pathlib import Path
source=Path(__file__).with_name('round3.py').read_text('utf8')
source=source.replace("OUT=ROOT/'output/c6-round3'","OUT=ROOT/'output/c6-round4'")
source=source.replace("==177", "==182")
source=source.replace("['teachers-atomic10-01','teachers-atomic10-02','teachers-atomic10-03','full-matrix-c6-r3']","['teachers-lists10-01','teachers-lists10-02','teachers-lists10-03','full-matrix-c6-r4']")
exec(compile(source,str(Path(__file__).with_name('round3.py')),'exec'))
