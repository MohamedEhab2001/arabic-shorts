"""Prepare the shop costumes in the episode cache. Preserve both original GLBs."""
import json
import struct

def costume(source, target, hero):
    data=source.read_bytes()
    length=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+length])
    binary=bytearray(data[28+length:])
    meshes={m['name']:m for m in doc['meshes']}

    def positions(name, fit,index=0):
        primitive=meshes[name]['primitives'][index]
        acc=doc['accessors'][primitive['attributes']['POSITION']]
        view=doc['bufferViews'][acc['bufferView']]
        assert acc['componentType']==5126 and acc['type']=='VEC3'
        start=view.get('byteOffset',0)+acc.get('byteOffset',0)
        points=[]
        for i in range(acc['count']):
            offset=start+i*view.get('byteStride',12)
            xyz=fit(*struct.unpack_from('<3f',binary,offset))
            struct.pack_into('<3f',binary,offset,*xyz)
            points.append(xyz)
        acc['min']=list(map(min,zip(*points)))
        acc['max']=list(map(max,zip(*points)))

    if hero:
        # The strap, seam, floating pin and hood were exported as one mesh.
        hood=meshes['Hood_Pin_Strap']
        hood['primitives']=[p for p in hood['primitives']
            if doc['materials'][p['material']]['name'] in {'d86410','ffb126','ffebc8','cd7346'}]
        assert len(hood['primitives'])==4
        bag=next(n for n in doc['nodes'] if n['name']=='Satchel')
        del bag['mesh'],bag['skin']
        # Tuck the open edge of the original MPFB jaw inside the closed neck.
        def neck(x,y,z):
            if y<1.325 or abs(x)>.121:return x,y,z
            f=min(1,(y-1.325)/.035)
            return x*(1-.61*f),y,z+(.025-z)*.83*f
        positions('base',neck)
        # Use a continuous sweatshirt colour across the triangulated cuffs.
        outfit=meshes['male_casualsuit01']['primitives']
        outfit[2]['material']=outfit[0]['material']
        # Compress the uneven trouser boundary with the same monotone map on both sides.
        def hem(x,y,z):
            if .758<y<.844:
                y+=max(0,1-abs(y-.815)/(.057 if y<.815 else .029))*(.815-y)*.9
            return x,y,z
        for index in [1,2]:positions('male_casualsuit01',hem,index)
    else:
        # Pull the temple hair behind the ear and clear the scalp at the crown.
        def hair(x,y,z):
            ear=max(0,1-abs(z-.054)/.057)*min(1,max(0,(1.526-y)/.055))
            crown=min(1,max(0,(y-1.50)/.094))
            cheek=min(1,max(0,(1.521-y)/.024))*min(1,max(0,(z-.055)/.025))
            return x*(1+.034*crown-.20*ear-.22*cheek),y+.005*crown,z-.018*ear-.015*cheek
        positions('short04',hair)
    js=json.dumps(doc,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4)
    target.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(binary),len(js),b'JSON')+
                       js+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
