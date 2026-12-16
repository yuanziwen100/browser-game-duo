from builder import *
def clear():
 bpy.ops.wm.read_factory_settings(use_empty=True)
def studio(size=576,target=(0,0,.113),clay=True):
 scene=bpy.context.scene
 scene.render.engine='BLENDER_WORKBENCH' if clay else 'CYCLES'
 scene.render.resolution_percentage=100
 scene.render.resolution_x=size;scene.render.resolution_y=size
 scene.render.film_transparent=False
 scene.render.image_settings.file_format='PNG'
 scene.render.image_settings.color_mode='RGB'
 world=scene.world=bpy.data.worlds.new('Grey cloth')
 world.color=(.036,.041,.049)
 if clay:
  s=scene.display.shading;s.light='STUDIO';s.color_type='SINGLE';s.single_color=(.53,.5,.46)
  s.studio_light='paint.sl';s.studiolight_rotate_z=.4
  s.show_shadows=True;s.show_cavity=True;s.cavity_type='BOTH';s.curvature_ridge_factor=1.03;s.curvature_valley_factor=.87
  s.cavity_valley_factor=1.22;s.cavity_ridge_factor=.54
  s.show_object_outline=False;s.show_specular_highlight=True;s.background_type='WORLD'
  scene.display.render_aa='16'
 cam=bpy.data.objects.new('Portrait',bpy.data.cameras.new('Portrait'))
 scene.collection.objects.link(cam);scene.camera=cam;cam.data.lens=84;cam.data.clip_start=.008
 return scene
def aim(scene,target=(0,0,.111),yaw=0,elev=0,d=.73):
 a=math.radians(yaw);b=math.radians(elev);cam=scene.camera
 cam.location=Vector(target)+Vector((d*sin(a)*cos(b),-d*cos(a)*cos(b),d*sin(b)))
 cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
def shot(scene,file):
 scene.render.filepath=str(root/'views'/file)
 bpy.ops.render.render(write_still=True)
