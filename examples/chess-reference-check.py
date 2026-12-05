"""Independent, standard-library-only reference calculation for the chess demo."""
import json
import math
import sys
from collections import defaultdict
from fractions import Fraction
from pathlib import Path

receipts = [json.loads(line) for line in Path(sys.argv[1]).read_text(encoding="utf-8-sig").splitlines() if line.strip()]
report = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8-sig"))
blocks = defaultdict(list)
for row in receipts:
    blocks[row["blockId"]].append(row)
scores = []
aborted = 0
seen_inputs = set()
for block in blocks.values():
    assert len(block) == 2 and block[0]["inputId"] == block[1]["inputId"]
    assert block[0]["seat1"] == block[1]["seat2"] and block[0]["seat2"] == block[1]["seat1"]
    assert block[0]["inputId"] not in seen_inputs
    seen_inputs.add(block[0]["inputId"])
    if any(row["outcome"] == "abort" for row in block):
        aborted += 1
        continue
    points = Fraction(0)
    for row in block:
        if row["outcome"] == "draw":
            points += Fraction(1, 2)
        elif row[row["outcome"]] == "mate-aware-v1":
            points += 1
    scores.append(points / 2)
mean = sum(scores) / len(scores)
radius = math.sqrt(math.log(40) / (2 * len(scores)))
interval = [max(0, float(mean) - radius), min(1, float(mean) + radius)]
assert report["analysis"]["unitCount"] == len(scores)
assert report["counts"]["blocks"]["unresolved"] == aborted
assert math.isclose(float(mean), report["analysis"]["mean"], rel_tol=1e-14)
assert all(math.isclose(x, y, abs_tol=1e-14) for x, y in zip(interval, report["analysis"]["conditional95Interval"]))
print(json.dumps({"reference":"Python fractions + math","receipts":len(receipts),"completedBlocks":len(scores),"abortedBlocks":aborted,"exactMean":str(mean),"interval":interval,"verified":True}))
