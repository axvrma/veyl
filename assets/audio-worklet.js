class SnapAudio extends AudioWorkletProcessor {
  constructor(){super();this.open=false;this.gain=0;this.previous=0.005;this.blocks=0;this.lastTransient=-1;this.port.onmessage=({data})=>{if(data.type==='gate')this.open=data.open===true;};}
  process(inputs,outputs){
    const input=inputs[0]?.[0],output=outputs[0];let sum=0,peak=0;
    if(input){for(let i=0;i<input.length;i++){const value=input[i];sum+=value*value;peak=Math.max(peak,Math.abs(value));}}
    const rms=Math.sqrt(sum/(input?.length||128));
    const transient=peak>.055&&peak>this.previous*5.5&&currentTime-this.lastTransient>.12;
    if(transient){this.lastTransient=currentTime;this.port.postMessage({type:'transient',strength:Math.min(1,peak*4),at:currentTime});}
    this.previous=Math.max(.003,this.previous*.94+rms*.06);
    for(let i=0;i<(output[0]?.length||0);i++){this.gain+=(Number(this.open)-this.gain)*.03;for(const channel of output)channel[i]=(input?.[i]||0)*this.gain;}
    if(++this.blocks%16===0)this.port.postMessage({type:'level',input:rms,output:rms*this.gain});
    return true;
  }
}
registerProcessor('snap-audio',SnapAudio);
