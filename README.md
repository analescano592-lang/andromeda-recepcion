# Andrómeda Dance School · Recepción

Aplicación de escritorio para la recepción de Andrómeda: caja diaria, cobro de cuotas e inscripciones,
Academy (profesorado), clases abiertas y box, talleres y workshops, competencias, almacén, muestras y reportes.

Funciona sin internet y sin instalar programas: es una página web local que se abre con Microsoft Edge
en su propia ventana. Los datos se guardan en el navegador de la computadora donde se usa.

## Instalar en una computadora

1. Descargá el repositorio (botón **Code → Download ZIP**) y descomprimilo.
2. Doble clic en **INSTALAR.bat**.
3. Se crea el ícono **Andrómeda Recepción** en el escritorio y en el menú Inicio.

Para actualizar a una versión nueva se repiten los mismos pasos; los datos cargados se conservan.
Más detalles en [LEEME.txt](LEEME.txt).

## Qué incluye

| Sección | Para qué |
|---|---|
| Caja del día | Apertura, cobros, egresos, anulaciones y cierre con arqueo de efectivo (efectivo vs. Mercado Pago). |
| Cobrar | Cuota mensual con precio según el día de pago (1–5, 6–10, 11–15, recargo desde el 16) e inscripción en 1 o 2 pagos. |
| Alumnos e inscripción | Alta de alumnos de grupo, Academy (Full / Middle + especializaciones) y sin grupo (combos semanales). |
| Cuotas / Ponerse al día | Quién pagó y quién no; carga de pagos anteriores sin afectar la caja. |
| Clases abiertas y box | Horarios, listas de asistencia (mín. 5 / máx. 30) y clases sueltas. |
| Competencias | Inscripción a la competencia y traslado, pagado / no pagado. |
| Talleres, Almacén, Muestras | Inscripciones y ventas con su cobro. |
| Reportes | Recaudación por medio y sector (gráficos), altas, bajas y deudores; exportación a Excel (CSV) e impresión. |

## Archivos

- `index.html`, `app.js`, `styles.css`: la aplicación.
- `logo.png`, `icono.png`, `icono.ico`: identidad visual.
- `INSTALAR.bat`, `instalar.ps1`, `LEEME.txt`: instalador para Windows.

## Datos y privacidad

Los datos de alumnos **no** se guardan en este repositorio. Viven sólo en cada computadora;
desde *Configuración → Descargar copia* se genera un respaldo `.json` que no hay que subir acá
(el `.gitignore` lo excluye).
