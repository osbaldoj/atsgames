# ATS Arcade 2.0 · seguimiento

Corte del 13 de diciembre de 2026. Las casillas abiertas indican trabajo pendiente aunque la primera entrega ya esté publicada. Mantener rutas, perfiles locales, páginas de empresa y el proceso GitHub → Cloudflare. Revisar DEVELOPMENT_PROGRESS y KNOWN_ISSUES antes de ampliar.

## Siete oleadas y veinte fases

1. Estabilidad
   - [x] 01. Inventario, puntuación editorial por juego y riesgos en GAME_AUDIT y GAME_QUALITY_MATRIX.
   - [ ] 12. Se comprobaron pérdida del contexto, recuperación y acceso alternativo. Faltan memoria prolongada, GPU modesta real y reducir el arranque de Highway.
   - [ ] 19. Regresión de 46 títulos y paquetes de simulación. Firefox y dispositivos físicos pendientes.
2. Descubrimiento
   - [x] 02. Destacados, recomendaciones, búsquedas, novedades por lote, partidas recuperables, recientes y avances silenciosos.
   - [x] 03. Afinidad local configurable y diversidad. Evaluar resultados de descubrimiento cuando existan mediciones.
   - [ ] 04. Fichas con captura, vídeo, objetivo, instrucciones, entradas, favoritos y similares. Ampliar consejos por juego.
   - [ ] 05. Colecciones, descripciones estáticas, enlaces, canonical y sitemap. Pendientes auditoría de indexación y metadatos en más idiomas.
3. Datos y comentarios
   - [ ] 10. Flujo de incidencias en piloto privado. Falta canal de recepción autorizado y revisión de capturas.
   - [ ] 11. Panel local de pruebas con embudos, retención y análisis por versión. Sin ingesta pública ni conclusiones sobre audiencia.
4. Retención y juego compartido
   - [x] 06. Perfil invitado, progreso, niveles, misiones, historial, avatares y logros fechados.
   - [ ] 07. Tres retos UTC, calendario, práctica y mate del día. Tres extras opcionales con repartos verificados, hoyos y pistas. Falta historial ampliado.
   - [ ] 08. Enlaces con semilla, apodo opcional y controles de versión. El grupo inicial de ocho juegos admite retos. Faltan repeticiones y QR.
   - [ ] 09. Récords locales. Clasificaciones entre usuarios requieren servicio y verificación de puntuaciones.
5. Juegos existentes
   - [ ] 15. Revisados los 41, cambios por juego en la matriz. Separar en el historial las seis revisiones nuevas por original y tres iteraciones adicionales por cada candidato comercial. Las revisiones anteriores del proyecto no cuentan como nuevas.
6. Expansión
   - [ ] 13. PWA, gestión de descargas y partidas sin red. Validar instalación, interrupciones y espacio limitado en teléfonos.
   - [ ] 14. Interfaz EN/ES, alias PT-BR, zh-Hans, ja y de. Falta traducción integral, validación lingüística y diagnósticos de cobertura.
   - [x] 16. Cinco juegos integrados y probados. Historial de iteraciones en arcade/{defense,pool,mahjong,fruit,farm}/REVIEW.md. Continuar ajuste y arte hacia 8,5.
   - [x] 17. Luma, GT y Bee seleccionados entre tres conceptos. Se mantienen el logo y los seis avatares anteriores.
7. Mejora continua
   - [x] 18. Comandos locales reutilizables y registro. Sin programación recurrente.
   - [ ] 20. Revisión independiente y correcciones de navegación. Repetir revisión integral con dispositivos y audiencia antes de cerrar el programa.

## Repetir la evaluación

Usar Node y Python del proyecto, npm ci y navegadores de Playwright. Desde el checkout público, ejecutar `npm run arcade:health` para construir y revisar rutas y recursos. Mantener en otra Terminal `npx --no-install wrangler dev --port 8891` y definir `export BASE=http://127.0.0.1:8891` para las pruebas de navegador. Evitar usar producción para las simulaciones.

- `npm run arcade:qa` valida, simula y recorre catálogo, servicio offline, navegación, tableros, retos, partidas y reinicios. El conjunto completo tarda varios minutos.
- `npm run arcade:performance` guarda una matriz por motor en arcade-results/live-{chromium,webkit} cuando BASE está definida. Archivar los resultados antes de repetir. El prefijo live solo indica BASE explícita.
- `npm run arcade:review -- --compare anterior.json actual.json` marca aperturas con más de 100 ms y 25 % de aumento para repetirlas en aislamiento. Omitir --compare para usar solo la matriz editorial.
- `npm run arcade:portfolio` ordena las notas. El criterio comercial también requiere diferenciación, viabilidad y evidencia futura de retención.

Los informes se escriben fuera de dist en arcade-results/review. Para comparar agregados autorizados, añadir `--aggregates archivo.json` a review o portfolio después del separador de npm. El formato es una lista de objetos con solo game, metric, current, previous, n y prior_n. Usar tasas 0–1 para early_exit, d7 con cohortes maduras, positive y open_rate. Usar enteros en unresolved. Cada par debe representar ventanas y segmentos equivalentes. El umbral de triaje es 100 por grupo, configurable con --minimum. Una señal pide investigar y no demuestra causalidad. Nunca añadir datos privados al repositorio.

## Despliegue y reversión

Validar el commit en un directorio limpio. Comprobar el padre de main, publicar por avance directo, esperar validate y Workers Builds y ejecutar `python3 scripts/verify_public.py --output arcade-results/public.json` sobre el mismo dist. Repetir navegación pública sin enviar datos. Si falla el producto, volver al último despliegue sano de Cloudflare y revertir los commits concretos en orden inverso, validar y volver a publicar por la misma vía. Evitar reescribir main o borrar datos locales.
