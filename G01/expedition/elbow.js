function elbowShape(root){
  const joints=[]
  root.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    const indices=mesh.geometry.attributes.skinIndex.array
    const forearm=mesh.skeleton.bones.findIndex(b=>b.name==='mixamorigRightForeArm')
    if(!indices.includes(forearm))return
    mesh.geometry=mesh.geometry.clone()
    const {skinIndex,skinWeight,position}=mesh.geometry.attributes
    const {bones,boneInverses}=mesh.skeleton
    for(const side of ['Left','Right']){
      const index=name=>bones.findIndex(b=>b.name==='mixamorig'+side+name)
      const arm=index('Arm'),elbow=index('ForeArm'),hand=index('Hand')
      const bind=i=>boneInverses[i].clone().invert()
      const point=i=>V().setFromMatrixPosition(bind(i))
      const center=point(elbow)
      const axis=point(hand).sub(point(arm)).normalize()
      const verts=[]
      for(let i=0;i<position.count;i++){
        const ids=new T.Vector4().fromBufferAttribute(skinIndex,i).toArray()
        const weights=new T.Vector4().fromBufferAttribute(skinWeight,i)
        const a=ids.indexOf(arm),b=ids.indexOf(elbow)
        const upper=a<0?0:weights.getComponent(a)
        const lower=b<0?0:weights.getComponent(b)
        if(upper+lower<.92)continue
        const origin=V().fromBufferAttribute(position,i)
        const offset=origin.clone().applyMatrix4(mesh.bindMatrix).sub(center)
        const along=offset.dot(axis)
        if(Math.abs(along)>.072)continue
        verts.push({i,origin,along,radial:offset.addScaledVector(axis,-along),lower:lower/(upper+lower)})
      }
      const matrix=new T.Matrix3(),offset=V(),delta=V()
      const current=i=>V().setFromMatrixPosition(bones[i].matrixWorld)
      const transform=i=>new T.Matrix3().setFromMatrix4(bones[i].matrixWorld.clone().multiply(boneInverses[i]).multiply(mesh.bindMatrix))
      joints.push(()=>{
        const pivot=current(elbow)
        const upper=current(arm).sub(pivot).normalize()
        const lower=current(hand).sub(pivot).normalize()
        const bend=T.MathUtils.smoothstep(upper.dot(lower),-.92,.24)
        const inward=upper.add(lower).normalize()
        const a=transform(arm),b=transform(elbow)
        const scale=bones[arm].getWorldScale(V()).x
        for(const v of verts){
          for(let k=0;k<9;k++)matrix.elements[k]=T.MathUtils.lerp(a.elements[k],b.elements[k],v.lower)
          const depth=offset.copy(v.radial).applyMatrix3(matrix).normalize().dot(inward)
          const inner=T.MathUtils.smoothstep(depth,-.55,.6)
          const taper=1-T.MathUtils.smoothstep(Math.abs(v.along),.015,.072)
          const lift=inner*.019*Math.exp(-((v.along/.033)**2))-(1-inner)*.014*Math.exp(-((v.along/.025)**2))
          delta.copy(inward).multiplyScalar(lift*bend*taper*scale)
          delta.applyMatrix3(matrix.invert()).clampLength(0,.022).add(v.origin)
          position.setXYZ(v.i,delta.x,delta.y,delta.z)
        }
        position.needsUpdate=true
      })
    }
  })
  return ()=>{
    root.updateWorldMatrix(true,true)
    for(const update of joints)update()
  }
}


