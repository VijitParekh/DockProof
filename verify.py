"""Replay a DockProof v2 transcript independently of the JS planner."""
from itertools import product
import json
from pathlib import Path
import sys
import re

rules = list(product((45,60,90,120), (15,30,60), (False,True),range(40,86,5)))
questions = list(product((61,78,98,111,123,137,161,187,212), (0,25,50)))

def price(rule, dwell, early):
    free, block, delayed, rate = rule
    due = dwell - free - early * delayed
    return max(0, (due + block - 1) // block) * block * rate * 100 // 60

def require(valid):
    if not valid:
        raise ValueError('Invalid evidence or inconsistent result')

def verify(data):
    require(data['version'] == 2 and isinstance(data['history'],list))
    rows = data['batch']
    require(isinstance(rows,list) and 1 <= len(rows) <= 200)
    require(len({r['id'] for r in rows}) == len(rows))
    for r in rows:
        require(re.fullmatch(r'[A-Za-z0-9_-]{1,24}', r['id']))
        require(all(type(r[k]) is int for k in ('early','dwell','count')))
        require(0 <= r['early'] <= r['dwell'] <= 1440 and 1 <= r['count'] <= 10000)
    past = data['accepted']
    require(isinstance(past,list) and 1 <= len(past) <= 50000)
    require(len({r['id'] for r in past}) == len(past))
    eligible = list(range(len(rules)))
    for r in past:
        require(re.fullmatch(r'[A-Za-z0-9_-]{1,24}',r['id']))
        require(all(type(r[k]) is int for k in ('early','dwell','fee')))
        require(0 <= r['early'] <= r['dwell'] <= 1440 and 0 <= r['fee'] <= 99999999)
        eligible = [i for i in eligible if price(rules[i],r['dwell'],r['early']) == r['fee']]
        require(eligible)
    misses = [0]*len(rules)
    for h in data['history']:
        q,v = h['q'],h['value']
        require(type(q) is int and 0 <= q < len(questions))
        labels = [price(rule,*questions[q]) for rule in rules]
        require(type(v) is int and (v == -1 or v in labels))
        require(type(h['demo']) is bool and (not h['demo'] or v == labels[rules.index((60,30,True,60))]))
        misses = [m + (v != p) for m,p in zip(misses,labels)]
    ids = [i for i in eligible if misses[i] <= 1]
    require(ids and data['policies'] == ids)
    intervals = []
    for r in rows:
        totals = [price(rules[i],r['dwell'],r['early'])*r['count'] for i in ids]
        intervals.append([min(totals),max(totals)])
    require(intervals == data['ranges'])
    return intervals

if __name__ == '__main__':
    print('Replayed fee ranges in cents', verify(json.loads(Path(sys.argv[1]).read_text())))
