# 8 Ball Pool · Candidato de ATS Arcade

13 de diciembre de 2026. Juego original con paño y bolas dibujados en Canvas, tres niveles de CPU, práctica y dos participantes en el mismo dispositivo. Sonidos generados por el sintetizador de Arcade. No se conectan partidas en línea.

## Reglas de la casa

El saque requiere una bola de color embocada o cuatro bolas de color distintas que toquen banda. Si entra la 8 durante el saque se repone. La mesa permanece abierta hasta la primera bola de grupo embocada legalmente después del saque. Si caen bolas de ambos grupos cuenta la primera en entrar. Hay que tocar primero una bola propia y después embocar o tocar banda. La falta concede bola en mano. La 8 se emboca en cualquier tronera después de vaciar el grupo. Embocarla antes de tiempo o con falta pierde la partida. En práctica vale cualquier orden y se puede mover la blanca después del saque.

## Iteraciones y evidencia

1. **Física.** La mesa calcula pasos de hasta 1/240 s con impulsos entre bolas de igual masa, rozamiento, amortiguación, extremos de banda redondeados y detección de seis troneras. Se ensayaron impacto frontal, inversión en banda, efecto lateral, retroceso y seguimiento. El efecto es una aproximación de juego.
2. **Reglas.** El estado de turno consume contacto inicial, bandas tras contacto y bolas embocadas en orden. Se comprobaron saque débil, reposición de la 8, doble embocada, cambio de turno, golpe incorrecto, blanca embocada, posición ocupada y final legal o prematuro.
3. **CPU.** El planificador evalúa rutas hacia cada tronera, proximidad, ángulo de corte y obstrucciones en ambos trayectos. La primera configuración fácil produjo un duelo de 106 tiros. Ajustar la desviación al recorrido redujo los fallos largos. La batería de 60 partidas, con 20 por nivel, cerró todas antes del límite de 80 tiros. Sumó 1 675 tiros, 805 entradas en tronera y 60 saques legales.
4. **Presentación.** Paño texturizado, ribetes, iluminación de las bolas, numeración, sombras, marcas de banda y tres colores. Se reutiliza la superficie de la mesa y se redibuja cuando cambia la vista o hay movimiento. Se revisaron las capturas de orientación vertical, horizontal, mesa abierta, menú y resultado. La portada amplía las mismas bolas y el taco. Las tres imágenes de la ficha proceden de una partida local del banco de pruebas.
5. **Control.** La mesa gira en vertical para aprovechar el área útil. Arrastre o toque para apuntar, botones para puntería fina, deslizador de potencia, efecto en el control de bola blanca y disparo separado. Tras una falta se elige la posición y se confirma. La pausa conserva el movimiento. Al reabrir se restaura la última mesa detenida.
6. **Segunda revisión.** Tras el saque el taco podía apuntar a un área vacía. Se orienta a una bola legal visible cuando existe y se destaca la primera colisión. En escritorio aparecen las bolas restantes. Se corrigió el contador del último golpe detrás del resultado y se verificó con captura.
7. **Prueba adicional.** Una corrida independiente con las semillas 300 a 539 hizo competir los dos lados con el mismo nivel y restauró cada estado no terminal. Terminaron las 240 partidas. Los máximos fueron 73, 48 y 30 tiros en fácil, medio y experto. Son partidas sintéticas.

## Repetir

- `node --import tsx arcade/pool/test.ts` comprueba reglas, física, estados y 60 partidas.
- `node arcade/pool/qa.mjs` comprueba Chromium y WebKit en diez tamaños de 375×667 a 2560×1440. Pasaron modos, pausa, reanudación, recarga, efecto, toque, teclado, tiro, una posición preparada para ganar con la 8 y destrucción de la vista. Evidencia local en arcade-results/pool.
- `node arcade/pool/qa.mjs --serve` permite jugar en localhost. `--art` vuelve a capturar los tres estados y dibuja la portada mediante la misma biblioteca gráfica.
- `node arcade/pool/qa.mjs --firefox` quedó pendiente. El proceso local de Firefox sin interfaz agotó el tiempo de arranque tras el error RenderCompositorSWGL antes de abrir la partida.

Evaluación editorial del candidato 8,0/10. Se distingue bien el objetivo inicial, el movimiento se estabiliza y la CPU ofrece oposición. La puntería fina en móvil, la lectura de franjas pequeñas, la dificultad con jugadores y el sonido en iPhone físico necesitan revisión. El banco aislado no verifica PWA, producción, montaje en el catálogo ni multijugador en línea.
