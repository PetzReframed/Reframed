"""Local error evidence only; never changes game state or sends reports."""
import json

def error_record(value):
    return {"name":getattr(value,"name",None) or type(value).__name__,"message":getattr(value,"message",None) or str(value),"stack":getattr(value,"stack",None)}

def json_default(value):
    if isinstance(value,BaseException):return error_record(value)
    return str(value)

def dumps(value):return json.dumps(value,indent=2,default=json_default)

def failure_report(save,**values):
    """Reporting errors must not prevent the caller's cleanup attempt."""
    try:save('failed',**values)
    except Exception as error:
        try:print(dumps({'reportingError':error_record(error),'originalFailure':values}),flush=True)
        except Exception:pass

SNAPSHOT=r"""()=>{const seen=new WeakSet(),encode=value=>JSON.stringify(value,(key,v)=>{if(v instanceof Error)return {name:v.name,message:v.message,stack:v.stack};if(v&&typeof v==='object'){if(seen.has(v))return '[Circular]';seen.add(v);}return v;});let snapshot;try{snapshot=entryModule.applicationSession.snapshot();}catch(error){snapshot={snapshotError:error};}return encode({snapshot,crashReports:[...document.querySelectorAll('.petz-crash-dialog textarea')].map(x=>x.value),dialogs:[...document.querySelectorAll('[role=alertdialog],dialog[open]')].map(x=>x.innerText)});} """
