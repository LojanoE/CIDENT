# CLAUDE.md (odontograma)

Se carga solo al trabajar en `web/src/features/odontograma/`.

**Boca 3D (`web/src/features/odontograma/3d/`):** geometría procedural sin modelos externos, con la apariencia portada de una referencia HTML. `geometrias.ts` arma cada diente como una malla única (raíz + corona + cúspides, color por vértice) con 6 grupos por región mayoritaria en el orden `[raíz, oclusal, vestibular, lingual, mesial, distal]` — la selección por cara usa `e.face.materialIndex` (la raíz equivale a diente completo y no se toca con la encía puesta), no lo rompas. `arcada.ts` define medidas por pieza, la arcada elíptica y la `colocacion(fdi)`; `Encia3D.tsx` barre un tubo superelíptico con papilas por esa misma curva. Con la encía visible las raíces quedan tapadas. Materiales cacheados en `materiales.ts`; el entorno usa `Lightformer` locales (sin HDRI por red), tone mapping ACES y sin postprocesado ni sombras.
