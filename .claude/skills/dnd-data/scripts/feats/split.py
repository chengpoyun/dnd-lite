# bundle.json -> huijiwiki-feats/{來源代號}/{名稱}.json（含清單欄位 list）
# 用法: python -I split.py data/import/huijiwiki-feats
import json, re, os, sys, collections
root = sys.argv[1]
b = json.load(open(os.path.join(root, 'bundle.json'), encoding='utf-8'))
safe = lambda s: re.sub(r'[\\/:*?"<>|\x00-\x1f]', '_', s).strip()
n = 0; seen = set(); keys = collections.Counter()
for x in b:
    j = json.loads(x['text']); j['list'] = x['meta']
    src = safe(j['mainSource']['source']); name = safe(j['displayName']['zh'])
    p = os.path.join(root, src, name + '.json'); assert p not in seen, p
    seen.add(p); os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(j, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); n += 1
    keys.update(j.keys())
print(len(b), 'entries ->', n, 'files'); print(dict(keys))
