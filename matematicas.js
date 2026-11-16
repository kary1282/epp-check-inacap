/* MATEMÁTICAS ABPro — contenidos vistos en clases.
   Ecuación de primer grado: faltantes = requeridos - presentes.
   Función lineal: f(x) = (100 / requeridos) * x, con x entero entre 0 y requeridos.
   Progresión aritmética semanal: a_n = a_1 + (n - 1) * 7 días.
   La matriz binaria se mantiene como estructura de datos, no como
   una operación avanzada que deban defender en la presentación.
*/
const ELEMENTOS = [
  'Delantal o cotona','Gafas de seguridad','Guantes adecuados a la práctica',
  'Calzado de seguridad dieléctrico','Overol o ropa de trabajo',
  'Calzado de seguridad según riesgo','Casco según evaluación de riesgo'
];
const LABORATORIOS = [
  {id:'robotica', nombre:'Robótica y Automatización', nota:'Requisitos informados por estudiante; confirmar con docente.'},
  {id:'hardware', nombre:'Laboratorio de Hardware y Software', nota:'Delantal informado por estudiante; confirmar con docente.'},
  {id:'mecanica', nombre:'Mecánica / Taller automotriz', nota:'Lista orientativa; casco y demás protección dependen de la actividad.'},
  {id:'electricidad', nombre:'Electricidad Industrial', nota:'Lista orientativa; protección específica según tensión y tarea.'}
];
const MATRIZ_EPP = [
  [1,1,1,1,0,0,0],
  [1,0,0,0,0,0,0],
  [0,1,1,0,1,1,0],
  [0,1,1,1,1,0,0]
];
function evaluarEPP(indice, disponibles){
  const R = MATRIZ_EPP[indice];
  const D = ELEMENTOS.map((_,i)=>disponibles.includes(i)?1:0);
  const F = R.map((r,i)=>r*(1-D[i]));
  const requeridos = R.reduce((a,b)=>a+b,0);
  const presentes = R.reduce((s,r,i)=>s+r*D[i],0);
  return {R,D,F,requeridos,presentes,porcentaje:requeridos?100*presentes/requeridos:null,
    faltantes:F.flatMap((f,i)=>f?[ELEMENTOS[i]]:[])};
}


// Función lineal f(x) = mx y ecuación x = total - presentes.
function matematicasBasicas(requeridos, presentes) {
  const pendiente = requeridos > 0 ? 100 / requeridos : null;
  return {
    pendiente,
    porcentaje: pendiente === null ? null : pendiente * presentes,
    faltantes: requeridos - presentes
  };
}
// Progresión aritmética: una clase por semana, con diferencia de 7 días.
function fechasSemanales(primeraFecha, cantidad = 4) {
  return Array.from({length:cantidad}, (_, i) => {
    const fecha = new Date(primeraFecha);
    fecha.setDate(fecha.getDate() + 7 * i);
    return fecha;
  });
}
