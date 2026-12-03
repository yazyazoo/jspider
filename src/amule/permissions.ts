import {normalizeAmuleBaseUrl} from './client';
function origin(base:string):string {const url=new URL(normalizeAmuleBaseUrl(base));return url.protocol+'//'+url.hostname+'/*';}
export function hasAmuleAccess(base:string,permissions=chrome.permissions):Promise<boolean>{return permissions.contains({permissions:['scripting'],origins:[origin(base)]});}
export function requestAmuleAccess(base:string,permissions=chrome.permissions):Promise<boolean>{return permissions.request({permissions:['scripting'],origins:[origin(base)]});}
