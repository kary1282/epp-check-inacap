'use strict';
class EvaluacionEPP {
 constructor(n,x){if(!Number.isInteger(n)||n<=0||!Number.isInteger(x)||x<0||x>n)throw new RangeError('Valores inválidos');this.n=n;this.x=x;}
 porcentaje(){return 100*this.x/this.n;}
 faltantes(){return this.n-this.x;}
 alerta(){const f=this.faltantes();if(f===0)return 'verde';if(this.x===0)return 'rojo';if(f===1)return 'amarillo';return 'rojo';}
}
if(typeof module!=='undefined')module.exports=EvaluacionEPP;
