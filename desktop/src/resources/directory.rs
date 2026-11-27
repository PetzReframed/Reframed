//! Operations below an open directory. Unix uses *at calls so a directory
//! renamed during a request stays the same directory. On Windows a handle
//! denies directory rename/delete while its child paths are being used.
use std::{fs::{self,File},io,path::{Path,PathBuf},sync::Arc};

pub struct Dir { pub path: PathBuf, file: File, _parent: Option<Arc<Dir>> }
#[cfg(unix)]
mod platform {
    use super::*;
    use std::{ffi::{CStr,CString},os::{fd::{AsRawFd,FromRawFd},unix::fs::OpenOptionsExt}};
    fn name(n:&str)->io::Result<CString>{CString::new(n).map_err(|_|io::Error::other("Invalid filename"))}
    fn result(v:i32)->io::Result<i32>{if v<0 {Err(io::Error::last_os_error())} else {Ok(v)}}
    fn at(d:&Dir,n:&str,flags:i32)->io::Result<File>{
        let n=name(n)?;
        let fd=result(unsafe{libc::openat(d.file.as_raw_fd(),n.as_ptr(),flags|libc::O_CLOEXEC|libc::O_NOFOLLOW|libc::O_NONBLOCK,0o600)})?;
        Ok(unsafe{File::from_raw_fd(fd)})
    }
    pub fn root(p:&Path)->io::Result<File>{fs::OpenOptions::new().read(true).custom_flags(libc::O_DIRECTORY|libc::O_NOFOLLOW).open(p)}
    pub fn child(d:&Dir,n:&str)->io::Result<File>{
        let c=name(n)?;
        if let Err(e)=result(unsafe{libc::mkdirat(d.file.as_raw_fd(),c.as_ptr(),0o700)}) {
            if e.kind()!=io::ErrorKind::AlreadyExists{return Err(e)}
        }
        at(d,n,libc::O_DIRECTORY|libc::O_RDONLY)
    }
    pub fn existing(d:&Dir,n:&str)->io::Result<File>{at(d,n,libc::O_DIRECTORY|libc::O_RDONLY)}
    pub fn open(d:&Dir,n:&str,create:bool)->io::Result<File>{at(d,n,if create{libc::O_RDWR|libc::O_CREAT|libc::O_EXCL}else{libc::O_RDONLY})}
    pub fn link(d:&Dir,n:&str,t:&Dir,m:&str)->io::Result<()>{
        let (n,m)=(name(n)?,name(m)?);
        result(unsafe{libc::linkat(d.file.as_raw_fd(),n.as_ptr(),t.file.as_raw_fd(),m.as_ptr(),0)})?;Ok(())
    }
    pub fn rename(d:&Dir,n:&str,t:&Dir,m:&str)->io::Result<()>{
        let (n,m)=(name(n)?,name(m)?);
        result(unsafe{libc::renameat(d.file.as_raw_fd(),n.as_ptr(),t.file.as_raw_fd(),m.as_ptr())})?;Ok(())
    }
    pub fn rename_new(d:&Dir,n:&str,t:&Dir,m:&str)->io::Result<()>{
        let (n,m)=(name(n)?,name(m)?);
        #[cfg(target_os="linux")]
        let status=unsafe{libc::renameat2(d.file.as_raw_fd(),n.as_ptr(),t.file.as_raw_fd(),m.as_ptr(),libc::RENAME_NOREPLACE)};
        #[cfg(target_os="macos")]
        let status=unsafe{libc::renameatx_np(d.file.as_raw_fd(),n.as_ptr(),t.file.as_raw_fd(),m.as_ptr(),libc::RENAME_EXCL)};
        result(status)?;Ok(())
    }
    pub fn unlink(d:&Dir,n:&str)->io::Result<()>{let n=name(n)?;result(unsafe{libc::unlinkat(d.file.as_raw_fd(),n.as_ptr(),0)})?;Ok(())}
    pub fn names(d:&Dir)->io::Result<Vec<String>>{
        // A fresh directory description starts each enumeration at offset 0.
        use std::os::fd::IntoRawFd;
        let fd=at(d,".",libc::O_DIRECTORY|libc::O_RDONLY)?.into_raw_fd();
        let dir=unsafe{libc::fdopendir(fd)};
        if dir.is_null(){let error=io::Error::last_os_error();unsafe{libc::close(fd)};return Err(error)}
        let mut names=Vec::new();
        loop {
            #[cfg(target_os="macos")] let errno=unsafe{libc::__error()};
            #[cfg(not(target_os="macos"))] let errno=unsafe{libc::__errno_location()};
            unsafe{*errno=0};
            let ent=unsafe{libc::readdir(dir)};
            if ent.is_null(){
                let error=unsafe{*errno};unsafe{libc::closedir(dir)};
                if error!=0{return Err(io::Error::from_raw_os_error(error))}
                break
            }
            let raw=unsafe{CStr::from_ptr((*ent).d_name.as_ptr())};
            if let Ok(n)=raw.to_str(){names.push(n.to_owned())}
        }
        Ok(names)
    }
}
#[cfg(windows)]
mod platform {
    use super::*;
    use std::os::windows::fs::{MetadataExt,OpenOptionsExt};
    const REPARSE:u32=0x400;
    const OPEN_REPARSE:u32=0x00200000;
    fn checked(file:File)->io::Result<File>{
        if file.metadata()?.file_attributes()&REPARSE!=0{return Err(io::Error::other("Resource reparse point"))}
        Ok(file)
    }
    pub fn root(path:&Path)->io::Result<File>{
        // Deny changes to the directory object (including setting a junction)
        // and deny its removal. Opening individual child files remains allowed.
        let file=checked(fs::OpenOptions::new().read(true).share_mode(1).custom_flags(0x02000000|OPEN_REPARSE).open(path)?)?;
        if !file.metadata()?.is_dir(){return Err(io::Error::other("Resource path is not a directory"))}Ok(file)
    }
    pub fn child(d:&Dir,n:&str)->io::Result<File>{
        let path=d.path.join(n);
        if let Err(e)=fs::create_dir(&path){if e.kind()!=io::ErrorKind::AlreadyExists{return Err(e)}}
        root(&path)
    }
    pub fn existing(d:&Dir,n:&str)->io::Result<File>{root(&d.path.join(n))}
    pub fn open(d:&Dir,n:&str,create:bool)->io::Result<File>{
        checked(fs::OpenOptions::new().read(true).write(create).create_new(create)
            .custom_flags(OPEN_REPARSE).open(d.path.join(n))?)
    }
    // A sibling name and a null RootDirectory let NT publish the child without
    // reopening its parent for write. The parent stays pinned against junction
    // changes and removal for the entire operation.
    fn publish_sibling(d:&Dir,n:&str,t:&Dir,m:&str,class:i32,replace:bool)->io::Result<()>{
        use std::{ffi::c_void,os::windows::io::AsRawHandle};
        #[repr(C)]
        struct FileNameInfo{replace:u32,root:*mut c_void,length:u32,name:[u16;255]}
        #[repr(C)]
        struct IoStatusBlock{status:usize,information:usize}
        #[link(name="ntdll")]
        extern "system"{
            fn NtSetInformationFile(file:*mut c_void,status:*mut IoStatusBlock,info:*const FileNameInfo,length:u32,class:i32)->i32;
            fn RtlNtStatusToDosError(status:i32)->u32;
        }
        if d.path!=t.path || m.is_empty() || m=="." || m==".." || m.contains(['/', '\\', ':', '\0']){
            return Err(io::Error::new(io::ErrorKind::InvalidInput,"Expected a sibling resource name"))
        }
        let mut info=FileNameInfo{replace:u32::from(replace),root:std::ptr::null_mut(),length:0,name:[0;255]};
        for (i,unit) in m.encode_utf16().enumerate(){
            let slot=info.name.get_mut(i).ok_or_else(||io::Error::new(io::ErrorKind::InvalidInput,"Resource name too long"))?;
            *slot=unit;info.length+=2;
        }
        // DELETE is required for rename. READ_ATTRIBUTES permits checking the
        // source opened with OPEN_REPARSE before passing its handle to NT.
        let file=checked(fs::OpenOptions::new().access_mode(0x10000|0x80).custom_flags(OPEN_REPARSE).open(d.path.join(n))?)?;
        let mut status=IoStatusBlock{status:0,information:0};
        let result=unsafe{NtSetInformationFile(file.as_raw_handle(),&mut status,&info,std::mem::size_of_val(&info) as u32,class)};
        if result<0{return Err(io::Error::from_raw_os_error(unsafe{RtlNtStatusToDosError(result)} as i32))}
        Ok(())
    }
    const FILE_RENAME_INFORMATION:i32=10;
    const FILE_LINK_INFORMATION:i32=11;
    pub fn link(d:&Dir,n:&str,t:&Dir,m:&str)->io::Result<()>{publish_sibling(d,n,t,m,FILE_LINK_INFORMATION,false)}
    pub fn rename(d:&Dir,n:&str,t:&Dir,m:&str)->io::Result<()>{publish_sibling(d,n,t,m,FILE_RENAME_INFORMATION,true)}
    pub fn rename_new(d:&Dir,n:&str,t:&Dir,m:&str)->io::Result<()>{publish_sibling(d,n,t,m,FILE_RENAME_INFORMATION,false)}
    pub fn unlink(d:&Dir,n:&str)->io::Result<()>{fs::remove_file(d.path.join(n))}
    pub fn names(d:&Dir)->io::Result<Vec<String>>{
        let mut names=Vec::new();for entry in fs::read_dir(&d.path)?{if let Ok(n)=entry?.file_name().into_string(){names.push(n)}}Ok(names)
    }
}
impl Dir {
    pub fn root(path:&Path)->io::Result<Arc<Self>>{
        let file=platform::root(path)?;Ok(Arc::new(Self{path:path.into(),file,_parent:None}))
    }
    pub fn child(self:&Arc<Self>,name:&str)->io::Result<Arc<Self>>{
        let file=platform::child(self,name)?;
        Ok(Arc::new(Self{path:self.path.join(name),file,_parent:Some(self.clone())}))
    }
    pub fn existing(self:&Arc<Self>,name:&str)->io::Result<Arc<Self>>{
        let file=platform::existing(self,name)?;
        Ok(Arc::new(Self{path:self.path.join(name),file,_parent:Some(self.clone())}))
    }
    pub fn read(&self,n:&str)->io::Result<File>{
        let f=platform::open(self,n,false)?;if !f.metadata()?.is_file(){return Err(io::Error::other("Resource is not a regular file"))}Ok(f)
    }
    pub fn create(&self,n:&str)->io::Result<File>{platform::open(self,n,true)}
    pub fn names(&self)->io::Result<Vec<String>>{platform::names(self)}
    pub fn link(&self,n:&str,t:&Dir,m:&str)->io::Result<()>{platform::link(self,n,t,m)}
    pub fn rename(&self,n:&str,t:&Dir,m:&str)->io::Result<()>{platform::rename(self,n,t,m)}
    pub fn rename_new(&self,n:&str,t:&Dir,m:&str)->io::Result<()>{platform::rename_new(self,n,t,m)}
    pub fn unlink(&self,n:&str)->io::Result<()>{platform::unlink(self,n)}
    pub fn sync(&self)->io::Result<()>{
        #[cfg(unix)] self.file.sync_all()?;
        Ok(())
    }
}
