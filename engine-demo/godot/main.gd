extends Node3D
var player: Node3D
var camera: Camera3D
var legs: Array[MeshInstance3D]=[]
var arms: Array[MeshInstance3D]=[]
var materials: Dictionary={}
var elapsed: float=0.0
var manual: bool=false
var x: float=0.0
var z: float=12.0
func vector(a: Array) -> Vector3:
	return Vector3(float(a[0]),float(a[1]),float(a[2]))
func material(c: String) -> StandardMaterial3D:
	if not materials.has(c):
		var m=StandardMaterial3D.new()
		m.albedo_color=Color(c)
		m.roughness=0.95
		materials[c]=m
	return materials[c]
func part(parent: Node3D,p: Array,s: Array,c: String,kind: String="box") -> MeshInstance3D:
	var instance=MeshInstance3D.new()
	if kind=="sphere":
		var shape=SphereMesh.new()
		shape.radius=0.5
		shape.height=1.0
		shape.radial_segments=12
		shape.rings=6
		instance.mesh=shape
		instance.scale=vector(s)
	elif kind=="cylinder":
		var shape=CylinderMesh.new()
		shape.top_radius=float(s[0])*0.5
		shape.bottom_radius=float(s[0])*0.5
		shape.height=float(s[1])
		shape.radial_segments=12
		instance.mesh=shape
	else:
		var shape=BoxMesh.new()
		shape.size=vector(s)
		instance.mesh=shape
	instance.material_override=material(c)
	parent.add_child(instance)
	instance.position=vector(p)
	return instance
func _ready() -> void:
	var env=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color(0.55,0.76,0.92)
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color(0.85,0.9,1.0)
	env.ambient_light_energy=0.75
	var world=WorldEnvironment.new()
	world.environment=env
	add_child(world)
	var sun=DirectionalLight3D.new()
	add_child(sun)
	sun.look_at_from_position(Vector3(30,50,20),Vector3.ZERO)
	sun.light_energy=1.1
	var data=JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
	for o in data:
		part(self,o.p,o.s,o.c,o.kind)
	player=Node3D.new()
	add_child(player)
	part(player,[0,1.2,0],[0.6,0.7,0.38],"#334f85")
	part(player,[0,1.82,0],[0.45,0.46,0.43],"#d8a37c","sphere")
	part(player,[0,1.5,0.27],[0.45,0.5,0.2],"#39404c")
	legs.append(part(player,[-0.18,0.48,0],[0.22,0.68,0.24],"#353b4e"))
	legs.append(part(player,[0.18,0.48,0],[0.22,0.68,0.24],"#353b4e"))
	arms.append(part(player,[-0.43,1.2,0],[0.19,0.61,0.2],"#d8a37c"))
	arms.append(part(player,[0.43,1.2,0],[0.19,0.61,0.2],"#d8a37c"))
	camera=Camera3D.new()
	add_child(camera)
	camera.current=true
	camera.fov=60
	camera.near=0.1
	camera.far=160
	var layer=CanvasLayer.new()
	add_child(layer)
	var label=Label.new()
	layer.add_child(label)
	label.position=Vector2(16,16)
	label.text="GODOT · WEBGL 2"
	label.add_theme_font_size_override("font_size",20)
	label.add_theme_color_override("font_shadow_color",Color("#14253b"))
	label.add_theme_constant_override("shadow_offset_x",2)
	label.add_theme_constant_override("shadow_offset_y",2)
	var hint=Label.new()
	layer.add_child(hint)
	hint.position=Vector2(16,505)
	hint.text="ENGINE COMPARISON · SAME SCENE / CAMERA ROUTE · WASD TO EXPLORE"
	hint.add_theme_font_size_override("font_size",15)
	hint.add_theme_color_override("font_shadow_color",Color("#14253b"))
	hint.add_theme_constant_override("shadow_offset_x",2)
	hint.add_theme_constant_override("shadow_offset_y",2)
func _process(delta: float) -> void:
	elapsed+=delta
	var t: float=fmod(elapsed,10.0)
	if OS.has_feature("web"):
		var override=JavaScriptBridge.eval("typeof window.demoTime === 'number' ? window.demoTime : -1",true)
		if override!=null and float(override)>=0:
			t=float(override)
	var dx: float=float(Input.is_physical_key_pressed(KEY_D))-float(Input.is_physical_key_pressed(KEY_A))
	var dz: float=float(Input.is_physical_key_pressed(KEY_S))-float(Input.is_physical_key_pressed(KEY_W))
	if dx!=0 or dz!=0:
		manual=true
	if manual:
		x+=dx*delta*5.0
		z+=dz*delta*5.0
	else:
		x=sin(t*0.5)*2.0
		z=12.0-t*3.0
	player.position=Vector3(x,0,z)
	var swing: float=sin(t*12.0)*0.65
	legs[0].rotation.x=swing
	legs[1].rotation.x=-swing
	arms[0].rotation.x=-swing
	arms[1].rotation.x=swing
	camera.position=Vector3(x+2.5,3.5,z+6.0)
	camera.look_at(Vector3(x,1.35,z-2.2))
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.demoReady=true",true)
