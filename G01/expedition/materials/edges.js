function islandEdges(parts) {
  const T = THREE
  const vertices = new Map()
  const links = new Map()
  const groups = new Map()
  function vertex(p) {
    const k = [p.x,p.y,p.z].map(x=>Math.round(x*100000)).join(',')
    if(!vertices.has(k))vertices.set(k,vertices.size)
    return vertices.get(k)
  }
  for(const part of parts) {
    if(!['timber','rock','brass'].includes(part.kind) || part.tidal)continue
    const points = Array.from({length:part.v.length/3},(_,i)=>new T.Vector3().fromArray(part.v,3*i))
    const ids = points.map(vertex)
    const faces = []
    groups.set(part,faces)
    for(let i=0;i<part.i.length;i+=3) {
      const indices = part.i.slice(i,i+3)
      const p = indices.map(j=>points[j])
      const n = T.Triangle.getNormal(...p,new T.Vector3())
      const face = {p,n,edges:[]}
      faces.push(face)
      if(n.lengthSq()<.5)continue
      for(let j=0;j<3;j++) {
        const k = (j+1)%3
        const a = ids[indices[j]], b = ids[indices[k]]
        if(a===b)continue
        const key = Math.min(a,b)+':'+Math.max(a,b)
        const tangent = p[k].clone().sub(p[j])
        const edgeLength = tangent.length()
        tangent.normalize()
        const edge = {origin:p[j],inward:n.clone().cross(tangent),face,strength:0}
        face.edges.push(edge)
        const other = links.get(key)
        if(!other) {
          links.set(key,edge)
          continue
        }
        links.delete(key)
        const dot = n.dot(other.face.n)
        if(dot>.96) {
          edge.next = other.face
          other.next = face
        } else if(dot<.90 && dot>-.995) {
          const sign = edge.inward.dot(other.face.n)<0 ? 1 : -1
          edge.strength = other.strength = sign * Math.min(1,(.97-dot)*2.25) * (.45+.55*T.MathUtils.smoothstep(edgeLength,.008,.049))
        }
      }
    }
  }
  return (part,geometry)=>{
    if(!groups.has(part))return geometry
    const flat = geometry.toNonIndexed()
    const distance = new Float32Array(part.i.length*4)
    const bend = new Float32Array(part.i.length*4)
    let count=0
    for(const [i,face] of groups.get(part).entries()) {
      const near = face.edges.filter(e=>e.strength)
      for(const e of face.edges) {
        if(e.next)for(const neighbor of e.next.edges) {
          if(neighbor.strength)near.push(neighbor)
        }
      }
      let slot=0
      for(const edge of near) {
        const d = face.p.map(v=>edge.inward.dot(v)-edge.inward.dot(edge.origin))
        if(Math.min(...d)<-.00005 || Math.min(...d)>.04)continue
        if(Math.max(...d)<.00001)continue
        for(let j=0;j<3;j++) {
          const at=i*12+j*4+slot
          distance[at]=Math.max(0,d[j])
          bend[at]=edge.strength
        }
        count++
        if(++slot===4)break
      }
    }
    flat.setAttribute('edgeDistance',new T.BufferAttribute(distance,4))
    flat.setAttribute('edgeBend',new T.BufferAttribute(bend,4))
    flat.userData.edgeBands=count
    return flat
  }
}
