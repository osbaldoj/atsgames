# Kingdom Defense

La campaña incluye ocho mapas trazados a mano sobre cuatro paletas. Los seis tipos de runa y sus costes están en sim.ts. Cada una admite dos mejoras sucesivas en la rama elegida. Diez criaturas, tres jefes, varias rutas, congelación y modo sin fin. No usa servicios ni material externo.

1. Simulación de pasos fijos y separación de rutas, daño, construcción y vista. El primer piloto perdía en seis mapas. Se mantuvieron las pruebas de derrota.
2. Reequilibrio de costes iniciales, ritmo, hielo y recompensa por mapa. El piloto final gana los ocho y conserva dos vidas en los dos últimos. No demuestra dificultad ideal para personas.
3. Terreno dibujado una vez por cambio de tamaño. Transposición en vertical, sombras, pinos, castillo y cuatro ambientes.
4. Mejoras en gemas, alcance, impactos, vuelo, curación y jefes. El modo de movimiento reducido suprime destellos de trayectoria y balanceo.
5. Indicaciones sonoras distintas para compra, error, inicio y fin de oleada. Límite de frecuencia para varias torres simultáneas. Revisión auditiva en altavoces pendiente.
6. Prueba integrada con Playwright. Se corrigieron el contenedor táctil, los precios superpuestos en 390 px, el borde inferior y la posibilidad de quedarse sin dinero tras vender la última torre.
7. Recuperación al principio de cada oleada y estrellas por mapa. Se verifica la reconstrucción de cada checkpoint durante la campaña y al salir y continuar en ambos motores. Reiniciar descarta la batalla actual.

Usar `node --import tsx arcade/defense/test.ts` y `BASE=http://127.0.0.1:8891 node arcade/defense/qa.mjs`. Las vistas de la ficha proceden del mismo motor en posiciones de demostración. El clip se graba en juego mediante arcade/qa/previews.mjs.

Quedan por evaluar partidas de larga duración en el modo sin fin y legibilidad de las parcelas en teléfonos compactos reales.
