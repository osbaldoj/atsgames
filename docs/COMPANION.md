# Luma · perfil de ATS Arcade

Comparamos tres siluetas con el mismo rostro a 150, 46 y 32 px en Chromium. La sonda rectangular conserva una expresión clara al reducirla, aunque sus versiones parecen casi idénticas. En el piloto domina el casco blanco. Elegimos la singularidad por su disco brillante, que sigue visible en el selector pequeño y conecta con el agujero negro de ATS.

- **Luma** mira de frente. El borde naranja enmarca el centro oscuro.
- **Luma GT** guiña el ojo y lleva una visera de carreras. Al revisar la primera muestra acortamos la visera para separarla del ojo.
- **Luma Bee** celebra con los ojos cerrados. Acercamos las antenas al centro para mantenerlas dentro del recorte circular.

`companion(index, expression?)` genera un SVG sin recursos externos. Los índices locales 0–2 corresponden a `companionNames`. Se puede elegir `curious`, `wink` o `cheer` con cualquier traje. El perfil gestiona los desbloqueos y las etiquetas accesibles. El grupo `.companion-eyes` permite controlar el parpadeo desde la hoja de estilos y respetar el movimiento reducido.

La comparativa local está en `arcade-results/companion/studies.png`. Para repetirla, renderizar `companionStudy(concept, index)` variando ambos valores de 0 a 2 en los tres tamaños. Esta prueba visual cubre las formas y el recorte. La animación y el acceso por nivel se verifican al integrar el perfil.
