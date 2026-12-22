from pathlib import Path
import json
for who in ['Hoba','Tota','Duo']:
 rows=[r for r in json.load(open('timing.json')) if (r[0]=='Pair')==(who=='Duo')]
 s='[gd_scene format=3]\n\n[ext_resource type="PackedScene" path="res://Core/Rigs/'+who+'.scn" id="1"]\n'
 ls=[]
 for ix,(cat,id,n,src) in enumerate(rows,2):
  s+=f'[ext_resource type="AnimationLibrary" path="res://Core/{cat}/{id}.res" id="{ix}"]\n'
  ls.append(f'&"{cat}_{id}": ExtResource("{ix}")')
 s+=f'\n[node name="{who}" instance=ExtResource("1")]\n\n[node name="AnimationPlayer" type="AnimationPlayer" parent="."]\nlibraries = {{\n'+',\n'.join(ls)+'\n}\n'
 Path(f'Core/{who}.tscn').write_text(s)
