import bpy,json
for k in ('leaf','lighter','smoker','cup'):
 d=json.load(open(k+'.json'))
 xyz=d['xyz'];f=d['indices']
 mesh=bpy.data.meshes.new(k)
 mesh.from_pydata([tuple(1000*x for x in xyz[i:i+3]) for i in range(0,len(xyz),3)],[],[f[i:i+3] for i in range(0,len(f),3)])
 ob=bpy.data.objects.new(k,mesh)
 bpy.context.collection.objects.link(ob)
 bpy.context.view_layer.objects.active=ob
 ob.select_set(True)
 mesh.remesh_voxel_size=.89
 bpy.ops.object.voxel_remesh()
 s=ob.modifiers.new(name="Smooth",type='SMOOTH');s.factor=.85;s.iterations=12
 bpy.ops.object.modifier_apply(modifier=s.name)
 de=ob.modifiers.new(name="Detail",type='DECIMATE');de.ratio=min(1,9550/len(ob.data.vertices));de.use_collapse_triangulate=True
 bpy.ops.object.modifier_apply(modifier=de.name)
 mesh=ob.data
 mesh.calc_loop_triangles()
 d={'v':[list(v.co) for v in mesh.vertices],'f':[list(t.vertices) for t in mesh.loop_triangles]}
 print(k,len(d['v']),len(d['f']))
 json.dump(d,open(k+'-mesh.json','w'))
 ob.select_set(False)
