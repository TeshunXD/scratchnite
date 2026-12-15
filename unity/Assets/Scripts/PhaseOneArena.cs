using System;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Webnite {
public sealed class PhaseOneArena : MonoBehaviour {
    CharacterController motor;
    Transform avatar, view;
    Camera cam;
    Material grass, stone, blue, wood, foliage;
    float yaw, pitch=15f, vertical, fps, fpsTime, jumpBuffer;
    int frames, quality=1;
    bool lastJump, lastQuality, lastMenu, paused=true;
    readonly int[] caps={120,90,60};
    readonly string[] labels={"Performance","Balanced","Quality"};
    Vector3 spawn=new Vector3(0,1,0);
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern float WebnitePadRead(int index);
#endif
    static float Pad(int i) {
#if UNITY_WEBGL && !UNITY_EDITOR
        return WebnitePadRead(i);
#else
        return 0;
#endif
    }
    static float Dead(float f) => Mathf.Abs(f)<.16f ? 0 : Mathf.Sign(f)*(Mathf.Abs(f)-.16f)/.84f;
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Boot() {
        if (FindFirstObjectByType<PhaseOneArena>()==null)
            new GameObject("Webnite Phase One").AddComponent<PhaseOneArena>();
    }
    Material Mat(Color c) {
        var template=Resources.Load<Material>("PhaseOneStandard");
        var m=template!=null?new Material(template):new Material(Shader.Find("Standard")); m.color=c; m.SetFloat("_Glossiness",.06f); m.enableInstancing=true; return m;
    }
    GameObject Box(string name,Vector3 pos,Vector3 scale,Material m) {
        var go=GameObject.CreatePrimitive(PrimitiveType.Cube); go.name=name;
        go.transform.position=pos; go.transform.localScale=scale;
        go.GetComponent<Renderer>().sharedMaterial=m; return go;
    }
    void Start() {
        grass=Mat(new Color(.33f,.58f,.23f)); stone=Mat(new Color(.64f,.68f,.72f));
        blue=Mat(new Color(.07f,.36f,.72f)); wood=Mat(new Color(.53f,.34f,.16f));
        foliage=Mat(new Color(.15f,.42f,.18f));
        RenderSettings.ambientLight=new Color(.68f,.72f,.8f);
        RenderSettings.fog=true; RenderSettings.fogColor=new Color(.58f,.76f,.9f);
        RenderSettings.fogMode=FogMode.Linear; RenderSettings.fogStartDistance=120; RenderSettings.fogEndDistance=300;
        var light=new GameObject("Sun").AddComponent<Light>(); light.type=LightType.Directional;
        light.transform.rotation=Quaternion.Euler(46,-35,0); light.intensity=1.1f; light.shadows=LightShadows.Soft;
        Box("Training island",new Vector3(0,-.5f,0),new Vector3(160,1,160),grass);
        Box("Main road",new Vector3(0,.015f,22),new Vector3(9,.03f,110),stone);
        for(int i=0;i<12;i++) {
            float x=(i%2==0?-1:1)*(14+(i%3)*9), z=12+i*4;
            Box("Building",new Vector3(x,2,z),new Vector3(6,4,7),i%3==0?blue:stone);
            Box("Roof",new Vector3(x,4.2f,z),new Vector3(6.5f,.4f,7.5f),wood);
        }
        var rng=new System.Random(42);
        for(int i=0;i<40;i++){
            float x=rng.Next(-72,73), z=rng.Next(-72,73);
            if(Mathf.Abs(x)<32 && z>-8 && z<65) continue;
            Box("Tree trunk",new Vector3(x,1.8f,z),new Vector3(.55f,3.6f,.55f),wood);
            var crown=GameObject.CreatePrimitive(PrimitiveType.Sphere);
            crown.transform.position=new Vector3(x,4,z); crown.transform.localScale=new Vector3(3.7f,4.4f,3.7f);
            crown.GetComponent<Renderer>().sharedMaterial=foliage; Destroy(crown.GetComponent<Collider>());
        }
        for(int i=0;i<5;i++) Box("Jump course",new Vector3(-8,.3f+i*.24f,-5-i*3),new Vector3(2,.6f+i*.48f,2),wood);
        var player=new GameObject("Player"); player.transform.position=spawn;
        motor=player.AddComponent<CharacterController>(); motor.height=1.8f; motor.radius=.35f;
        motor.center=new Vector3(0,.9f,0); motor.stepOffset=.35f;
        var body=GameObject.CreatePrimitive(PrimitiveType.Capsule);
        body.name="Prototype character"; body.transform.SetParent(player.transform,false); body.transform.localPosition=new Vector3(0,.9f,0);
        body.transform.localScale=new Vector3(.7f,.9f,.7f); body.GetComponent<Renderer>().sharedMaterial=blue;
        Destroy(body.GetComponent<Collider>()); avatar=body.transform;
        cam=Camera.main;
        if(cam==null){cam=new GameObject("Player Camera").AddComponent<Camera>(); cam.tag="MainCamera"; cam.gameObject.AddComponent<AudioListener>();}
        view=cam.transform; cam.clearFlags=CameraClearFlags.SolidColor; cam.backgroundColor=new Color(.48f,.73f,.93f); cam.nearClipPlane=.12f; cam.farClipPlane=320;
        ApplyQuality(); PlaceCamera(true);
    }
    void ApplyQuality(){
        QualitySettings.vSyncCount=0; Application.targetFrameRate=caps[quality];
        QualitySettings.antiAliasing=quality==2?2:0;
        QualitySettings.shadows=quality==0?ShadowQuality.Disable:ShadowQuality.All;
        QualitySettings.shadowDistance=quality==2?60:30;
    }
    void SetPaused(bool value){
        paused=value; Cursor.lockState=value?CursorLockMode.None:CursorLockMode.Locked; Cursor.visible=value;
    }
    void Update(){
        float dt=Time.deltaTime;
        frames++; fpsTime+=Time.unscaledDeltaTime;
        if(fpsTime>=.5f){fps=frames/fpsTime; frames=0; fpsTime=0;}
        bool menu=Pad(13)>.5f;
        if(Input.GetKeyDown(KeyCode.Escape)||(menu&&!lastMenu)) SetPaused(!paused);
        lastMenu=menu;
        bool q=Pad(7)>.5f;
        if(Input.GetKeyDown(KeyCode.F2)||(q&&!lastQuality)){quality=(quality+1)%3;ApplyQuality();}
        lastQuality=q;
        if(paused){ if(Input.GetMouseButtonDown(0)||Input.GetKeyDown(KeyCode.Return)||Pad(4)>.5f) SetPaused(false); return; }
        if(Cursor.lockState==CursorLockMode.None && Input.GetMouseButtonDown(0)) SetPaused(false);
        yaw+=Input.GetAxisRaw("Mouse X")*2.2f+Dead(Pad(2))*150*dt;
        pitch=Mathf.Clamp(pitch-Input.GetAxisRaw("Mouse Y")*2.2f+Dead(Pad(3))*100*dt,-35,65);
        float x=(Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0)+Dead(Pad(0));
        float z=(Input.GetKey(KeyCode.W)?1:0)-(Input.GetKey(KeyCode.S)?1:0)-Dead(Pad(1));
        Vector3 local=Vector3.ClampMagnitude(new Vector3(x,0,z),1);
        Vector3 movement=Quaternion.Euler(0,yaw,0)*local;
        bool sprint=Input.GetKey(KeyCode.LeftShift)||Pad(14)>.5f;
        bool jump=Input.GetKey(KeyCode.Space)||Pad(4)>.5f;
        if(jump&&!lastJump) jumpBuffer=.12f;
        lastJump=jump; jumpBuffer-=dt;
        if(motor.isGrounded){vertical=-2; if(jumpBuffer>0){vertical=7.1f; jumpBuffer=0;}}
        else vertical-=21f*dt;
        motor.Move((movement*(sprint?8.2f:5.1f)+Vector3.up*vertical)*dt);
        if(movement.sqrMagnitude>.01f) avatar.rotation=Quaternion.Slerp(avatar.rotation,Quaternion.LookRotation(movement),1-Mathf.Exp(-18*dt));
        if(motor.transform.position.y<-12||Input.GetKeyDown(KeyCode.R)){motor.enabled=false;motor.transform.position=spawn;motor.enabled=true;vertical=0;}
    }
    void LateUpdate(){if(motor!=null) PlaceCamera(false);}
    void PlaceCamera(bool instant){
        Quaternion rotation=Quaternion.Euler(pitch,yaw,0);
        Vector3 pivot=motor.transform.position+Vector3.up*1.55f;
        Vector3 offset=rotation*new Vector3(.75f,.15f,-3.8f);
        float distance=offset.magnitude;
        // Exclude the player's own collider from the camera cast.
        int layer=motor.gameObject.layer; motor.gameObject.layer=2;
        if(Physics.SphereCast(pivot,.16f,offset.normalized,out RaycastHit hit,distance,Physics.DefaultRaycastLayers,QueryTriggerInteraction.Ignore))
            distance=Mathf.Max(.25f,hit.distance-.1f);
        motor.gameObject.layer=layer;
        Vector3 target=pivot+offset.normalized*distance;
        view.position=instant?target:Vector3.Lerp(view.position,target,1-Mathf.Exp(-22*Time.deltaTime)); view.rotation=rotation;
    }
    void OnGUI(){
        GUI.Box(new Rect(10,10,290,75),"WEBNITE / UNITY — PHASE 1");
        GUI.Label(new Rect(20,34,270,22),$"{fps:F0} FPS | {SystemInfo.graphicsDeviceType} | {labels[quality]}");
        GUI.Label(new Rect(20,55,270,22),"F2: graphics   R: reset   Esc: pause");
        if(paused){
            float w=Mathf.Min(460,Screen.width-20), x=(Screen.width-w)/2,y=Screen.height*.4f;
            GUI.Box(new Rect(x,y,w,130),"TRAINING ISLAND — PROTOTYPE");
            GUI.Label(new Rect(x+12,y+26,w-24,22),"WASD / mouse • Shift sprint • Space jump");
            GUI.Label(new Rect(x+12,y+48,w-24,22),"Browser controller: sticks, A/cross, L3, Y/triangle");
            if(GUI.Button(new Rect(x+12,y+80,w-24,35),"PLAY / click to capture mouse")) SetPaused(false);
        } else GUI.Label(new Rect(Screen.width/2-4,Screen.height/2-12,20,24),"+");
    }
}
}
