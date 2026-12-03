import type {MediaKind} from '../domain/models';
export interface AmuleConnection { amuleBaseUrl:string; amulePassword:string }
export interface AmuleQuery { title:string; year:string; mediaKind:MediaKind; season?:number; italianOnly?:boolean }
export interface AmuleSession { readonly webUiUrl:string; connect(signal?:AbortSignal):Promise<void> }
