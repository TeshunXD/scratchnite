using System;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

namespace Webnite.Editor {
public static class WebniteBuild {
    const string ScenePath="Assets/Scenes/TrainingIsland.unity";
    [MenuItem("Webnite/Prepare Phase 1")]
    public static void Prepare(){
        Directory.CreateDirectory("Assets/Scenes");
        Directory.CreateDirectory("Assets/Resources");
        AssetDatabase.Refresh();
        const string materialPath="Assets/Resources/PhaseOneStandard.mat";
        if(AssetDatabase.LoadAssetAtPath<Material>(materialPath)==null){
            var shader=Shader.Find("Standard");
            if(shader==null) throw new Exception("Standard shader unavailable.");
            AssetDatabase.CreateAsset(new Material(shader),materialPath);
        }
        var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
        EditorSceneManager.SaveScene(scene,ScenePath);
        EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
        PlayerSettings.companyName="Webnite";
        PlayerSettings.productName="Webnite Unity Edition";
        PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.WebGL,false);
        PlayerSettings.SetGraphicsAPIs(BuildTarget.WebGL,new[]{GraphicsDeviceType.WebGPU,GraphicsDeviceType.OpenGLES3});
        PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Gzip;
        PlayerSettings.WebGL.decompressionFallback=true;
        PlayerSettings.WebGL.template="APPLICATION:Default";
        AssetDatabase.SaveAssets();
    }
    [MenuItem("Webnite/Build Browser Prototype")]
    public static void Build(){
        try {
            Prepare();
            string output="Builds/Webnite";
            var args=Environment.GetCommandLineArgs();
            for(int i=0;i<args.Length-1;i++) if(args[i]=="-buildPath") output=args[i+1];
            Directory.CreateDirectory(output);
            var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
                scenes=new[]{ScenePath},locationPathName=output,target=BuildTarget.WebGL,options=BuildOptions.None
            });
            if(report.summary.result!=BuildResult.Succeeded) throw new Exception("Web build failed: "+report.summary.result);
            Debug.Log("Webnite build: "+output+" bytes: "+report.summary.totalSize);
        } catch(Exception e){
            Debug.LogException(e);
            if(Application.isBatchMode) EditorApplication.Exit(1); else throw;
        }
    }
}
}
