"""Only approval renders. Does not import classes.py or run classes.sh.
From the repository root with Blender 5.2:
  blender -b --factory-startup --offline-mode --python-exit-code 1 -P scripts/blender/preview.py
Append e.g. -- dorn to work on one of the four views.
"""
from pathlib import Path
import sys
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from render import MEDIA, aim, softbox
from preview_forms import Workshop
from preview_materials import palette

ASSETS = HERE.parents[1] / 'assets'
VIEWS = {
    'legionaer': ('Grimdark-Legionär mit Atemmaske und Antenne.png', (512,770), 1650),
    'aschenbund': ('Aschenbund-Infanterist mit Glutaugen-1.png', (316,502), 1075),
    'lichtfalke': ('Gotische Raumfregatte Lichtfalke-2.png', (780,392), 1616),
    'dorn': ('Dorn, die dreizackige Chaos-Fregatte-3.png', (788,360), 1580),
}


def export(scene, master, dest, ship):
    # Filter premultiplied RGBA in Blender. For 5:3 use the centre of the square,
    # leaving equal scale along both axes. Masters stay in the local production tree.
    w,h = (320,192) if ship else (224,224)
    frame=bpy.data.images.load(str(master), check_existing=False)
    # The byte PNG contains unassociated sRGB samples. Convert before resampling
    # so invisible edge colours cannot contribute to a partially covered pixel.
    import numpy as np
    rgba=np.empty(512*512*4,dtype=np.float32)
    frame.pixels.foreach_get(rgba)
    rgba=rgba.reshape(-1,4)
    rgb=rgba[:,:3]
    rgb[:]=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)*rgba[:,3:4]
    linear=bpy.data.images.new('Supersampled',width=512,height=512,alpha=True,float_buffer=True)
    linear.alpha_mode='PREMUL'
    linear.pixels.foreach_set(rgba.ravel())
    linear.scale(w,w)
    frame=bpy.data.images.new('Sprite',width=w,height=h,alpha=True,float_buffer=True)
    frame.alpha_mode='PREMUL'
    start=4*w*((w-h)//2)
    frame.pixels[:]=linear.pixels[start:start+4*w*h]
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    dest.parent.mkdir(parents=True,exist_ok=True)
    frame.save_render(str(dest),scene=scene)


def draw(key, draft=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path,center,extent=VIEWS[key]
    ship=key in ('lichtfalke','dorn')
    chaos=key in ('aschenbund','dorn')
    image=bpy.data.images.load(str(ASSETS/'references'/path))
    if tuple(image.size) != ((1024,1536) if key=='legionaer' else (1536,1024)):
        raise ValueError(f'Unexpected dimensions for {path}')
    workshop=Workshop(palette(image,center,chaos,ship),center)
    if ship:
        from preview_hulls import frigate
        frigate(workshop,chaos)
    else:
        from preview_figures import infantry
        infantry(workshop,chaos)
    render_view(key,image,extent,ship,chaos,draft)


def render_view(key,image,extent,ship,chaos,draft,roll=0):
    """Reuse the approved camera, Cycles settings and export for standalone models."""
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=8 if draft else 160
    scene.cycles.use_denoising=False
    scene.cycles.use_adaptive_sampling=False
    scene.cycles.filter_width=1.15
    scene.cycles.max_bounces=3
    scene.cycles.seed=152
    scene.cycles.sample_clamp_indirect=3
    scene.render.film_transparent=True
    scene.render.resolution_x=scene.render.resolution_y=512
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.image_settings.color_depth='8'
    scene.view_settings.view_transform='Standard'
    scene.world=bpy.data.worlds.new('Umber')
    scene.world.color=(.28,.29,.33)
    softbox('Key | vellum',(-5,7,10),1780,7,(1,.85,.67))
    softbox('Fill | slate',(8,1,7),740,6,(.59,.77,1))
    softbox('Rim | furnace',(2,7,-4),2450,4,(1,.42,.18) if chaos else (1,.74,.46))
    camera=bpy.data.cameras.new('Approval view')
    camera.type='ORTHO'
    camera.ortho_scale=extent/100
    scene.camera=bpy.data.objects.new('Camera',camera)
    bpy.context.collection.objects.link(scene.camera)
    aim(scene.camera,(0,0,38),(0,0,0))
    if roll:
        # Keep the sheet projection locked to the model while framing tall ships.
        from math import radians
        scene.camera.rotation_euler.z += radians(roll)
    folder=MEDIA/'renders'/'preview'
    folder.mkdir(parents=True,exist_ok=True)
    master=folder/(key+('-draft' if draft else '')+'.png')
    scene.render.filepath=str(master)
    if not draft:
        scenes=MEDIA/'scenes'/'preview'
        scenes.mkdir(parents=True,exist_ok=True)
        image.pack()
        bpy.context.preferences.filepaths.save_version=0
        bpy.context.preferences.filepaths.file_preview_type='NONE'
        bpy.ops.wm.save_as_mainfile(filepath=str(scenes/(key+'.blend')),compress=True)
    bpy.ops.render.render(write_still=True)
    if not draft:
        export(scene,master,ASSETS/'preview'/(key+'.png'),ship)


if __name__=='__main__':
    if not bpy.app.background or bpy.app.online_access:
        raise RuntimeError('Use blender -b --factory-startup --offline-mode')
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    subjects=[arg for arg in args if arg!='--draft'] or list(VIEWS)
    if not set(subjects)<=VIEWS.keys():
        raise ValueError('Allowed: '+', '.join(VIEWS))
    for subject in subjects:
        draw(subject, '--draft' in args)
