from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def observe_weather_draw_source(source):
    # Sprite_Salon_Weather's Draw (10001270 of Salon.env) draws only while +3c60 and then runs Alpo's Draw (4ac7e0,
    # drawAlpo of web/petz/native-toy-drawing.js): one TextureDrawing of the film's current frame WORD (+112) with the
    # constant 253, through the TextureDrawing service the module keeps for each world. The observer wraps that one
    # call and records it after it returns; an error of the observer itself is kept in __salonWeatherObserverError
    # and leaves the draw's result unchanged.
    service="if(!textures){textures=createNativeTextureDrawing(world);texturesByWorld.set(world,textures);}"
    old="return textures.draw(view,view.field112,destination,bounds,clip,253);"
    new="""const result=textures.draw(view,view.field112,destination,bounds,clip,253);try{if(nativeKitchenPropKind(actor.execution.field0)==='salonweather'){const h=nativeRuntimeMemoryFor(actor),rows=globalThis.__salonWeatherDraws??=[],rect=r=>[r.field0,r.field4,r.field8,r.fieldc];rows.push({tick:world.getShlGlobals().field368,token:h.token(actor),frame:view.field112,group:String.fromCharCode(...view.field10).split('\\0')[0],clip:rect(clip),bounds:rect(bounds)});if(rows.length>128)rows.shift();}}catch(error){globalThis.__salonWeatherObserverError=String(error?.stack??error);}return result;"""
    assert source.count(service)==1 and source.count(old)==1,'exact guarded Salon weather draw branch'
    return source.replace(old,new)

def visible_weather_draw(row):
    flags=row['media']['weather'];kind='Snow' if flags[1] else 'Rain'
    group=kind+('N' if row['media']['night'] else 'D')
    prop=row['inventory']['fixtures'][0 if flags[1] else 1];token=prop['token']
    rect=prop['rect'];screen=row['weather']['screen']
    if not (rect[0]<rect[2] and rect[1]<rect[3] and rect[0]<screen[2] and rect[2]>screen[0] and rect[1]<screen[3] and rect[3]>screen[1]):return []
    return [d for d in row['weather']['draws'] if d['token']==token and d['group']==group and d['tick']>=row['inventory']['tick']-5 and max(d['clip'][0],d['bounds'][0],screen[0])<min(d['clip'][2],d['bounds'][2],screen[2]) and max(d['clip'][1],d['bounds'][1],screen[1])<min(d['clip'][3],d['bounds'][3],screen[3])]
