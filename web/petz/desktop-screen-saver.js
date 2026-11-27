const commands=new Map([[0x4e21,'activate'],[0x4e2c,'options']]);

export function desktopScreenSaverConfiguration(config,view){
 const enabled=view.__REFRAMED_WINDOWS_PETZ_SAVER__===true;
 return {...config,desktopScreenSaver:enabled};
}

export function desktopScreenSaverAction(id){return commands.get(id);}

export function openDesktopScreenSaver(view,action){
 if(view.__REFRAMED_WINDOWS_PETZ_SAVER__!==true||!['activate','options'].includes(action))return false;
 view.location.assign('/__desktop/screensaver/'+action);return true;
}
