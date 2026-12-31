// More precision for the primary readouts, with bounded width at cosmic scales.
const suffixes=['','K','M','B','T','Qa','Qi','Sx','Sp'];
export function economyMoney(value) {
    if(!Number.isFinite(value))return '—';
    if(value===0)return '$0';
    if(Math.abs(value)<1000)return `$${value.toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(value)?0:2,maximumFractionDigits:2})}`;
    const group=Math.floor(Math.log10(Math.abs(value))/3);
    if(group>=suffixes.length)return `$${value.toExponential(4).replace('e+','e')}`;
    const scaled=Number((value/1000**group).toPrecision(5));
    if(Math.abs(scaled)>=1000)return economyMoney(Math.sign(value)*1000**(group+1));
    return `$${scaled.toLocaleString('en-US',{maximumFractionDigits:4})}${suffixes[group]}`;
}
export const economyRate=value=>`${economyMoney(value)}/s`;
// Fixed precision for the two primary HUD counters. Purchase prices keep their
// existing precision; large balances retain the game's normal abbreviations.
export function hudMoney(value) {
    if(!Number.isFinite(value))return '\u2014';
    const decimals={minimumFractionDigits:2,maximumFractionDigits:2};
    let group=Math.abs(value)<1000?0:Math.floor(Math.log10(Math.abs(value))/3);
    const scientific=()=>`$${value.toExponential(2).replace('e+','e')}`;
    if(group>=suffixes.length)return scientific();
    let scaled=value/1000**group;
    if(Math.abs(Number(scaled.toLocaleString('en-US',{...decimals,useGrouping:false})))>=1000){
        group++;if(group>=suffixes.length)return scientific();scaled=value/1000**group;
    }
    return `$${scaled.toLocaleString('en-US',decimals)}${suffixes[group]}`;
}
export const hudRate=value=>`${hudMoney(value)}/s`;
export const profitFactor=value=>!Number.isFinite(value)?'—':Math.abs(value)>=1e6
    ?`×${value.toExponential(3).replace('e+','e')}`
    :`×${Number(value.toPrecision(4)).toLocaleString('en-US',{maximumFractionDigits:3})}`;
