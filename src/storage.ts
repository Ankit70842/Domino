import {validate,type Scenario} from './engine.ts'
export function parse(text:string):Scenario{
 if(text.length>500000)throw Error('File too large')
 const data:unknown=JSON.parse(text)
 validate(data)
 return data
}
export function shareUrl(s:Scenario,url:string){
 return `${url.split('#')[0]}#model=${encodeURIComponent(JSON.stringify(s))}`
}
export function shared(hash:string){
 return parse(decodeURIComponent(hash.slice('#model='.length)))
}
