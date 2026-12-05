# Benchmark Competitivo Vertical & Ingeniería de Fórmulas de Alto ROI — FIGURA (9 Rubros)

> **Propósito:** Documento maestro de inteligencia competitiva (Global vs. Chile/LatAm) y especificación de fórmulas operativas, KPIs y brechas de mercado para los 9 módulos especialistas (`/especialidad`) de FIGURA.
> **Alineación técnica:** Sincronizado con `src/lib/industries.ts` y la arquitectura de 5 módulos base + 1 módulo especialista por rubro.

---

## 1. Resumen Ejecutivo: La "Tasa del Stack Híbrido" en Chile y LatAm

El análisis de los líderes globales y regionales en los 9 rubros objetivo de FIGURA revela una fractura estructural consistente en el mercado hispanohablante:

1. **Software Vertical Global (EE. UU. / Europa):** Plataformas como *Tripleseat, Productive, Procore, Galley, Rentman, Katana, ServiceTitan, Clio* y *Tourplan* ofrecen profundidad operativa sobresaliente, pero **carecen de localización tributaria chilena nativa** (SII: DTE, IVA Crédito/Débito 19%, Retención de Boletas de Honorarios 15,25% Ley 21.133, Servicios Exentos Ley 21.420, Exportación Turística Art. 12 E N°17, F29 y contratos en UF). Su adopción en PyMEs de Chile exige pagar suscripciones en USD + un ERP contable local + planillas Excel puente.
2. **ERPs Contables y POS Locales (Chile / LatAm):** Soluciones como *Defontana, Nubox, Softland, Manager, Obuma, Toteat, Fudo* o *iConstruye* dominan el cumplimiento fiscal SII o la operación de caja/abastecimiento, pero **no resuelven la ingeniería de márgenes pre-venta, simuladores de escandallo/cubicaciones, control de alcance (scope creep) ni cotización ejecutiva rápida**.
3. **Posicionamiento Diferencial de FIGURA:** Unifica en un solo flujo **Cotizador Ejecutivo + Módulo Especialista de Ingeniería Operativa (`/especialidad`) + Motor Tributario SII/UF + Tesorería y Consolidación de Margen Real**, eliminando las planillas paralelas que destruyen entre un 5% y un 14% del EBITDA en PyMEs de servicios y producción.

### Matriz Comparativa Consolidada (9 Verticales)

| # | Rubro FIGURA (`IndustryType`) | Referentes Globales | Referentes Chile / LatAm | Brecha Crítica del Mercado | Módulo Especialista FIGURA (`/especialidad`) | KPI Estrella de ROI |
|---|---|---|---|---|---|---|
| 1 | `eventos_banqueteria` | Tripleseat, Caterease, Rentman, Current RMS | Odoo (custom), Defontana/Nubox + Excel | Desconexión entre BEO/barra, prorrateo por PAX y retención 15,25% de staff/artistas | **Barra, PAX & Minutero** | Margen Neto por PAX y Costo por Trago Servido |
| 2 | `marketing_audiovisual` | Productive.io, Scoro, FunctionFox, Celoxis | Monday/ClickUp + Frame.io + Nubox/Maxxa | Ceguera ante horas extras de rodaje, rondas de revisión (scope creep) y pass-through de pauta | **Call Sheet & Entregables** | Realización de Fee (%) y Sobrecosto por Revisión Extra |
| 3 | `construccion_arquitectura` | Procore, Buildertrend, Autodesk PlanGrid | iConstruye, Presto Chile, Softland/SICO | Brecha entre cubicación inicial y avance real cobrado en Estados de Pago con retenciones | **Estados de Pago (EDP)** | Desviación Costo Real vs. Avance Certificado (%) |
| 4 | `catering_foodservice` | Galley, Apicbase, MarketMan | Toteat, Fudo, Bsale | POS locales no modelan mermas de cocción ni reajustan márgenes ante alzas de distribuidoras | **Escandallo & Food Cost** | Food Cost Real (%) y Costo Neto por Ración con Merma |
| 5 | `ferias_stands_b2b` | Rentman, Flex Rental, ExpoCAD, Momentus | Odoo Rental (partners), Excel + ERP local | Fugas en consumo eléctrico (kW), rigging, turnos nocturnos de montaje y gráfica de última hora | **Configurador Stand m²** | Margen por m² Construido y Ratio Costo Montaje Nocturno |
| 6 | `maestranza_muebles` | Katana, MRPeasy, Cabinet Vision | Obuma (metalmecánica), Manager, Odoo MRP | Despunte no costeado en planchas/perfiles y falta de trazabilidad de HH de taller vs. instalación | **Orden de Taller & Corte** | % Aprovechamiento de Plancha/Perfil y Margen por OT |
| 7 | `ingenieria_hvac` | ServiceTitan, Jobber, Simpro | Fracttal One, DataScope | CMMS enfocados en activos/checklists sin cálculo térmico BTU/TR conectado a cotización y SLA | **Carga BTU & Mantención** | Margen por Equipo/TR y Cumplimiento SLA Preventivo |
| 8 | `consultoria_juridico` | Clio, BigTime, Harvest | Lemontech (TimeBillingX / LemonSuite), Aptus | Software legal cobra por licencias altas y no alerta sobre quema de bolsas UF ni mezcla Socio/Analista | **Bolsa de Horas & UF** | Burn-Rate Mensual (%) y Tarifa Realizada (Blended UF/h) |
| 9 | `turismo_mice` | Tourplan, Lemax, Cvent, Travefy | TOOGO, Ezus, Tourwriter + Excel | ERPs legacy tardan 6-12 meses en implementar; falta prorrateo dinámico de liberados (TC) y régimen IVA vs. Exportación | **Rooming & Liquidación PAX** | Margen Neto por PAX y Diferencial Tributario IVA vs. Exento |

---

## 2. Análisis Profundo por Vertical y Especificación de Fórmulas

### 2.1 Productoras de Eventos y Banqueterías (`eventos_banqueteria`)
* **Módulo Especialista:** `Barra, PAX & Minutero`
* **Competidores Globales:**
  * **Tripleseat:** Líder en ventas para venues, captura de leads y emisión de BEOs (*Banquet Event Orders*). *Debilidad:* Se detiene antes del costeo de producción, logística de barra e inventario operativo.
  * **Caterease:** Suite robusta de banquetería (layouts, órdenes de cocina, facturación). *Debilidad:* Interfaz pesada, soporte mayoritariamente en inglés y nula integración SII.
  * **Rentman / Current RMS:** Estándar para arriendo de audio/iluminación y scheduling de crew. *Debilidad:* No modelan gastronomía, barras ni porciones por PAX.
* **Realidad Chile / LatAm:** Las productoras combinan Excel para presupuestos por PAX con *Defontana/Nubox* para facturación y pagos manuales de boletas de honorarios a garzones, bartenders y DJs.
* **Brechas Operativas que FIGURA Resuelve:**
  * Olvido sistemático de costos ocultos: hielo, cristalería de reposición (quiebre), fletes nocturnos y retención de honorarios 15,25% (que muchas productoras absorben sin saberlo).
  * Cambios de último minuto en cantidad de invitados (PAX) sin recalcular proporcionalmente brigada de garzones ni litros de barra.
* **Fórmulas de Alto ROI y KPIs:**
  * **Tragos Totales Proyectados:** $\text{Tragos} = \text{PAX} \times \text{Horas\_Barra} \times \text{Tasa\_Consumo\_Hora}$ (benchmark corporativo: `1.5` tragos/hr; matrimonios/fiestas: `2.0–2.5` tragos/hr).
  * **Botellas Requeridas (750 ml, rinde 14–16 tragos de 45–50 ml):** $\text{Botellas} = \lceil (\text{Tragos} \times \%\text{Mix\_Destilado}) / 15 \times (1 + \%\text{Merma\_Barra}) \rceil$ (merma estándar: `8%`).
  * **Hielo Requerido (kg):** $\text{Hielo\_kg} = \text{PAX} \times 0.75\text{ kg}$ (en verano o barra extendida >4h: `1.0 kg/PAX`).
  * **Cristalería con Factor de Quiebre:** $\text{Vasos} = \lceil \text{PAX} \times 2.5 \times 1.10 \rceil$ (10% reposición/quiebre).
  * **Dotación de Staff (Ratio Operativo):**
    * Garzones (cena servida): $\text{Garzones} = \lceil \text{PAX} / 12 \rceil$ (cóctel: `1:20`).
    * Bartenders: $\text{Bartenders} = \lceil \text{PAX} / 55 \rceil$ (barra coctelería de autor: `1:40`).
  * **Costo Bruto Boleta de Honorarios (si productora asume retención SII 15,25%):**
    $$\text{Costo\_Bruto\_Empresa} = \frac{\text{Pago\_Líquido\_Acordado}}{1 - 0.1525} = \frac{\text{Líquido}}{0.8475}$$
  * **KPIs Clave:** `Costo por PAX`, `Margen por PAX`, `Costo por Trago Servido`, `Ratio Costo Staff / Venta Neta (%)`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta partidas agrupadas de *Insumos Barra (destilados, mixers, hielo)*, *Cristalería & Reposición*, y *Brigada Staff (Garzones + Bartenders en boleta con gross-up opcional)*.

---

### 2.2 Agencias de Marketing, Publicidad y Audiovisual (`marketing_audiovisual`)
* **Módulo Especialista:** `Call Sheet & Entregables`
* **Competidores Globales:**
  * **Productive.io:** Referente moderno para agencias (presupuestos, utilización de equipo, rentabilidad por cliente). *Debilidad:* Cobro en USD por usuario, sin cálculo de boletas de honorarios ni DTE SII.
  * **Scoro:** Gran profundidad financiera y pronóstico de caja. *Debilidad:* Curva rígida para dinámicas rápidas de rodaje y rental de equipos.
  * **FunctionFox / Celoxis:** Timesheets y PPM corporativo; poco ágiles para productoras audiovisuales.
* **Realidad Chile / LatAm:** Stack fragmentado: *Monday/ClickUp* para tareas + *Frame.io* para feedback + Excel para presupuestos de rodaje + *Nubox/Maxxa* para facturación.
* **Brechas Operativas que FIGURA Resuelve:**
  * **Overtime de Rodaje:** Jornadas que pasan de 10h a 12–14h disparan recargos de crew (1.5x) y días adicionales de rental de cámaras sin cobrarse al cliente.
  * **Scope Creep en Postproducción:** Rondas de cambios ilimitadas que pulverizan el margen del editor/colorista.
  * **Contaminación por Pass-Through:** Incluir inversión en Meta/Google Ads como ingreso propio infla falsamente la facturación y distorsiona el margen real de la agencia.
* **Fórmulas de Alto ROI y KPIs:**
  * **Costo Jornada Crew + Overtime:**
    $$\text{Costo\_Crew} = \text{Tarifa\_Jornada\_10h} + \left(\max(0, \text{Horas\_Reales} - 10) \times \frac{\text{Tarifa\_Jornada\_10h}}{10} \times 1.5\right)$$
  * **Ajuste Boleta de Honorarios (15,25%):** $\text{Bruto\_Crew} = \text{Costo\_Crew\_Líquido} / 0.8475$.
  * **Costo Oculto de Scope Creep (Revisiones Extra):**
    $$\text{Fuga\_Revisiones} = \sum \max(0, \text{Rondas\_Reales}_i - \text{Rondas\_Incluidas}_i) \times \text{Horas\_Por\_Ronda}_i \times \text{Costo\_Hora\_Post}$$
  * **Prorrateo de Rodaje por Entregable (ej. Pack Reels):**
    $$\text{Costo\_Unitario\_Pieza} = \frac{\text{Costo\_Rodaje\_Compartido} + \text{Rental\_Equipos} + \text{Catering\_Set}}{\text{N\_Entregables}} + \text{Costo\_Post\_Unitario}$$
  * **Margen Real de Agencia (AGI — Agency Gross Income):**
    $$\text{Margen\_AGI\%} = \frac{\text{Venta\_Neta} - \text{Pass\_Through\_Pauta} - \text{Costos\_Directos\_Producción}}{\text{Venta\_Neta} - \text{Pass\_Through\_Pauta}} \times 100$$
  * **KPIs Clave:** `Margen AGI (%)`, `Fuga por Revisiones Extra (CLP)`, `Costo Efectivo por Entregable`, `Ratio Horas Extras de Rodaje`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta *Jornadas Crew Técnico (con overtime y retención)*, *Rental de Equipos*, y *Entregables / Rondas Adicionales de Postproducción*.

---

### 2.3 Constructoras Menores, Remodelaciones y Arquitectura (`construccion_arquitectura`)
* **Módulo Especialista:** `Estados de Pago (EDP)`
* **Competidores Globales:**
  * **Procore:** Estándar enterprise global en gestión de obra y finanzas. *Debilidad:* Ticket alto en USD, sobredimensionado para remodelaciones y obras menores.
  * **Buildertrend:** Fuerte en remodelación residencial EE. UU. *Debilidad:* Sin soporte para UF, Estados de Pago chilenos ni retenciones contractuales locales.
  * **Autodesk PlanGrid / Fieldwire:** Planos en terreno; no gestionan facturación por avance ni rentabilidad SII.
* **Realidad Chile / LatAm:** **iConstruye** domina compras/bodega en grandes constructoras CChC y **Presto Chile** domina cubicaciones/APUs, pero las constructoras menores y oficinas de arquitectura gestionan los **Estados de Pago (EDP)** en planillas Excel propensas a errores de arrastre en anticipos y retenciones.
* **Brechas Operativas que FIGURA Resuelve:**
  * Error en cálculo acumulado vs. período actual en Estados de Pago.
  * Descalce de caja al olvidar amortizar proporcionalmente el anticipo inicial o aplicar mal la retención de garantía (5%–10%).
  * Obras adicionales (extras) ejecutadas en terreno sin quedar formalizadas en un EDP.
* **Fórmulas de Alto ROI y KPIs:**
  * **Avance del Período por Partida $i$:**
    $$\Delta\%_i = \%\text{Avance\_Acumulado\_Actual}_i - \%\text{Avance\_Anterior}_i$$
    $$\text{Monto\_Período}_i = \text{Presupuesto\_Contrato}_i \times \Delta\%_i$$
  * **Subtotal EDP del Período (Neto):** $\text{EDP\_Bruto} = \sum \text{Monto\_Período}_i + \sum \text{Obras\_Extra\_Aprobadas}$.
  * **Amortización de Anticipo (proporcional al % de avance del período):**
    $$\text{Amortización\_Anticipo} = \text{EDP\_Bruto} \times \%\text{Anticipo\_Contractual}$$
  * **Retención de Garantía (estándar Chile: 5% a 10% sobre avance bruto):**
    $$\text{Retención\_Garantía} = \text{EDP\_Bruto} \times \%\text{Retención}$$
  * **Líquido Neto a Facturar (EDP) y Total con IVA (19%):**
    $$\text{Neto\_A\_Facturar} = \text{EDP\_Bruto} - \text{Amortización\_Anticipo} - \text{Retención\_Garantía}$$
    $$\text{Total\_Factura\_EDP} = \text{Neto\_A\_Facturar} \times 1.19$$
  * **Equivalencia Contractual en UF:** $\text{Monto\_UF} = \text{Neto\_A\_Facturar\_CLP} / \text{Valor\_UF\_Día}$.
  * **KPIs Clave:** `% Avance Físico vs. Financiero`, `Fondo de Garantía Acumulado Retenido (CLP/UF)`, `Saldo por Amortizar de Anticipo`, `Desviación Costo Real vs. Certificado (%)`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta el certificado del *Estado de Pago N°X* desglosando partidas ejecutadas en el período, línea de descuento por *Amortización de Anticipo* y *Retención de Garantía*.

---

### 2.4 Catering Corporativo y Food Service Industrial (`catering_foodservice`)
* **Módulo Especialista:** `Escandallo & Food Cost`
* **Competidores Globales:**
  * **Galley Solutions:** "Culinary OS" líder en escalamiento de recetas, rendimientos (yields) y mermas en cocinas industriales. *Debilidad:* Enterprise en USD, sin SII.
  * **Apicbase / MarketMan:** Líderes en sub-recetas, inventario y OCR de facturas de proveedores. *Debilidad:* Sin tributación chilena (exentos vs. afectos, F29).
* **Realidad Chile / LatAm:** **Toteat** y **Fudo** lideran el POS gastronómico con integración SII, pero su costeo de recetas está pensado para restaurantes con comanda directa, no para **contratos mensuales de casinos corporativos, colaciones transportadas y coffee breaks B2B** con merma de cocción y logística refrigerada.
* **Brechas Operativas que FIGURA Resuelve:**
  * Cotizar sobre peso bruto de compra en lugar de peso neto útil tras limpieza y cocción (una proteína con 25% de merma encarece el costo real en **+33,3%**).
  * Omitir packaging térmico/biodegradable y despacho refrigerado del escandallo por ración.
* **Fórmulas de Alto ROI y KPIs:**
  * **Factor de Rendimiento (Yield) y Costo Efectivo por Unidad Útil:**
    $$\text{Yield} = 1 - \%\text{Merma}$$
    $$\text{Costo\_Efectivo\_kg} = \frac{\text{Precio\_Compra\_Neto\_kg}}{\text{Yield}}$$
    *(Ejemplo: Pollo comprado a $4.000/kg neto con 20% merma $\rightarrow$ costo real útil = `$4.000 / 0.80 = $5.000/kg`).*
  * **Costo Directo de Receta por Ración:**
    $$\text{Costo\_Ración} = \sum \left(\text{Gramaje\_Neto\_Porción}_i \times \text{Costo\_Efectivo\_g}_i\right) + \text{Packaging\_Unitario} + \frac{\text{Despacho\_Refrigerado}}{\text{N\_Raciones}}$$
  * **Precio de Venta Sugerido según Food Cost Objetivo (benchmark corporativo: 28%–35%):**
    $$\text{Precio\_Venta\_Neto} = \frac{\text{Costo\_Insumos\_Ración}}{\text{Food\_Cost\_Objetivo}}$$
  * **Lista de Compras Bruta para $N$ Raciones:**
    $$\text{Compra\_Bruta\_kg}_i = \frac{\text{Gramaje\_Neto\_Porción}_i \times N_{\text{raciones}}}{1000 \times (1 - \%\text{Merma}_i)}$$
  * **KPIs Clave:** `Food Cost Real (%)`, `Costo por Ración con Merma (CLP)`, `Margen de Contribución por Ración`, `Impacto de Alza de Proveedor en Contrato Mensual`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta la partida *Menú / Ración Escandallada* (cantidad = $N$ raciones, costo unitario = costo efectivo con merma + packaging, ganancia = según Food Cost objetivo) + línea opcional de *Despacho Refrigerado*.

---

### 2.5 Productoras de Ferias, Stands y Montajes B2B (`ferias_stands_b2b`)
* **Módulo Especialista:** `Configurador Stand m²`
* **Competidores Globales:**
  * **Rentman / Flex Rental Solutions / Current RMS:** Excelentes para inventario de truss, pantallas LED, audio y cuadrillas. *Debilidad:* No cubican automáticamente stands por frente × fondo, muros abiertos ni gráficas m².
  * **ExpoCAD / ExpoFP / Momentus:** Orientados a organizadores de ferias y recintos (venta de piso), no a la productora que diseña, fabrica y monta el stand para el expositor.
* **Realidad Chile / LatAm:** Productoras en recintos como *Espacio Riesco, Metropolitan Santiago* o *FISA* cotizan stands en Excel con alto riesgo de omitir potencia eléctrica (kW), puntos de rigging en techo, fletes de retorno y recargos de desmontaje de madrugada.
* **Brechas Operativas que FIGURA Resuelve:**
  * Subestimar los metros cuadrados reales de gráfica (muros perimetrales + counter + cenefas según configuración: *Isla 4 frentes, Península 3 frentes, Esquina 2 frentes, Pasillo 1 frente*).
  * Sobrecostos en consumo eléctrico (trifásico vs. monofásico) y acreditación/EPP de cuadrillas nocturnas.
* **Fórmulas de Alto ROI y KPIs:**
  * **Superficie y Perímetro de Muros según Tipología del Stand:**
    * $\text{Área\_m2} = \text{Frente} \times \text{Fondo}$
    * $\text{Muros\_Lineales} = \begin{cases} \text{Frente} + 2 \times \text{Fondo} & \text{Pasillo (1 frente abierto)} \\ \text{Frente} + \text{Fondo} & \text{Esquina (2 frentes abiertos)} \\ \text{Frente} & \text{Península (3 frentes abiertos)} \\ 0\text{ (o tótem central)} & \text{Isla (4 frentes abiertos)} \end{cases}$
    * $\text{Gráfica\_m2} = (\text{Muros\_Lineales} \times \text{Altura\_Muro}) + \text{Gráfica\_Counter\_m2}$
  * **Demanda Eléctrica Estimada (kW):**
    $$\text{Potencia\_kW} = \frac{(\text{Área\_m2} \times 45\text{ W}) + (\text{Pantallas\_LED\_m2} \times 600\text{ W}) + (\text{Equipos\_Extras\_W})}{1000} \times 1.20\text{ (factor seguridad)}$$
    *(Si $\text{Potencia\_kW} > 6\text{ kW}$, alertar requerimiento de empalme trifásico en recinto ferial).*
  * **Puntos de Rigging (si aplica estructura colgante / cenefa):** $\text{Puntos\_Rigging} = \max(4, \lceil \text{Perímetro\_Cenefa} / 3.5 \rceil)$.
  * **Dotación Cuadrilla Montaje/Desmontaje Nocturno:**
    $$\text{Técnicos} = \max(2, \lceil \text{Área\_m2} / 9 \rceil), \quad \text{Costo\_Montaje} = \text{Técnicos} \times \text{Jornadas} \times \text{Tarifa\_Turno} \times (1 + \%\text{Recargo\_Nocturno})$$
  * **KPIs Clave:** `Precio y Margen por m² de Stand`, `Ratio Gráfica / Estructura`, `Potencia Eléctrica Requerida (kW)`, `Incidencia Montaje Nocturno sobre Margen (%)`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta *Estructura & Tarima Stand ($\text{m}^2$)*, *Impresión e Instalación Gráfica ($\text{m}^2$)*, *Empalme Eléctrico / Rigging*, y *Cuadrilla Montaje y Desmontaje*.

---

### 2.6 Talleres de Maestranza, Carpintería Metálica y Muebles (`maestranza_muebles`)
* **Módulo Especialista:** `Orden de Taller & Corte`
* **Competidores Globales:**
  * **Katana Cloud Manufacturing / MRPeasy:** Sólidos en BOM, rutas de trabajo y control de planta. *Debilidad:* Sin localización SII, complejos para talleres PyME de 5–25 maestros.
  * **Cabinet Vision (Hexagon):** Oro en CAD/CAM y nesting de madera. *Debilidad:* No cubre metalmecánica/acero ni gestión comercial/financiera.
* **Realidad Chile / LatAm:** *Obuma* (con módulo metalmecánico), *Manager* y *Odoo* tienen presencia en Chile, pero la mayoría de talleres a medida siguen cotizando "al ojo" multiplicando materiales por 2x o 2.5x sin medir el **despunte real** ni las **horas hombre (HH) de soldadura/pintura/instalación**.
* **Brechas Operativas que FIGURA Resuelve:**
  * Comprar materiales por unidad exacta sin contabilizar el despunte (merma de corte típica: 12%–18% en planchas de melamina/terciado y 8%–12% en perfiles de acero de 6 metros).
  * Consumibles invisibles (discos de corte, electrodos/alambre MIG, gas, lijas, tapacantos, quincallería) y cuellos de botella en etapas de taller (`Diseño → Corte → Armado → Pintura → Despacho`).
* **Fórmulas de Alto ROI y KPIs:**
  * **Planchas Requeridas con Despunte (plancha estándar Chile `1.83 × 2.50 m = 4.575 m²` o `1.52 × 2.44 m = 3.71 m²`):**
    $$\text{Planchas} = \left\lceil \frac{\text{Área\_Neta\_Piezas\_m2}}{\text{Área\_Plancha\_m2} \times (1 - \%\text{Despunte})} \right\rceil$$
  * **Tiras de Perfil Acero (tira estándar Chile `6.0 m`):**
    $$\text{Tiras\_6m} = \left\lceil \frac{\text{Metros\_Lineales\_Netos}}{6.0 \times (1 - \%\text{Despunte\_Acero})} \right\rceil$$
  * **Factor Consumibles de Taller (si no se detallan uno a uno):** $\text{Consumibles} = (\text{Costo\_Acero} + \text{Costo\_Tableros}) \times 0.08$ (benchmark 7%–10%).
  * **Costo Total Orden de Trabajo (OT):**
    $$\text{Costo\_OT} = \text{Materiales\_Con\_Despunte} + \text{Consumibles} + (\text{HH\_Taller} \times \text{Tarifa\_HH\_Taller}) + (\text{HH\_Instalación} \times \text{Tarifa\_HH\_Terreno}) + \text{Pintura\_m2}$$
  * **KPIs Clave:** `% Aprovechamiento de Material (1 - %Despunte)`, `Costo HH Taller vs. HH Instalación`, `Margen Real por OT (%)`, `Lead Time por Etapa`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta *Tableros / Planchas (con despunte)*, *Perfiles de Acero (tiras 6m)*, *Consumibles & Pintura*, y *Horas Hombre Taller + Instalación*.

---

### 2.7 Ingeniería, Mantenimiento Industrial y Climatización HVAC (`ingenieria_hvac`)
* **Módulo Especialista:** `Carga BTU & Mantención`
* **Competidores Globales:**
  * **ServiceTitan:** Estándar norteamericano para HVAC residencial/comercial. *Debilidad:* Costo prohibitivo en USD y arquitectura ligada a telefonía/impuestos de EE. UU.
  * **Jobber / Simpro:** Excelente UX (Jobber) y job-costing (Simpro), pero sin localización SII ni cálculo térmico integrado.
* **Realidad Chile / LatAm:** **Fracttal One** (CMMS/IoT) y **DataScope** (checklists móviles en terreno) son líderes regionales en mantenimiento, pero están enfocados en el *departamento de mantención o registro de inspecciones*, dejando un vacío en el **dimensionamiento térmico comercial (BTU/TR) conectado directo al presupuesto de equipos, cañerías y SLA preventivo**.
* **Brechas Operativas que FIGURA Resuelve:**
  * Subdimensionar o sobredimensionar equipos (BTU/h) en visitas técnicas por no considerar altura de techo, radiación solar (orientación norte/poniente en Chile), ocupantes o carga térmica de servidores.
  * Perder rentabilidad en contratos de mantención preventiva por viáticos, salidas a región y tiempo no facturado en checklists de puesta en marcha (vacío, presurización con nitrógeno, amperaje).
* **Fórmulas de Alto ROI y KPIs:**
  * **Carga Térmica Total (BTU/h) — Método Simplificado de Ingeniería Comercial:**
    $$\text{BTU\_Base} = \text{Área\_m2} \times \text{Factor\_Zona\_BTU\_m2} \times \left(\frac{\text{Altura\_m}}{2.6}\right)$$
    *(Factores referencia Chile: Oficina/Comercio estándar `600 BTU/m²`, Exposición solar alta/vidriado `750 BTU/m²`, Sala Servidores/Cocina `1.000+ BTU/m²`).*
    $$\text{BTU\_Total} = \text{BTU\_Base} + (\text{Personas} \times 500) + (\text{Equipos\_Eléctricos\_W} \times 3.412)$$
  * **Toneladas de Refrigeración (TR) y Selección Comercial:**
    $$\text{TR} = \frac{\text{BTU\_Total}}{12.000}$$
    *(Sugerir equipos comerciales estándar: `9.000`, `12.000`, `18.000`, `24.000`, `36.000`, `48.000`, `60.000 BTU`).*
  * **Ingreso Recurrente Anual de Contrato SLA Preventivo:**
    $$\text{ARR\_Mantención} = \text{N\_Equipos} \times \text{Tarifa\_Unitaria\_Visita} \times \text{Visitas\_Año}$$
  * **KPIs Clave:** `BTU/h y TR Calculados`, `Margen por Equipo Instalado`, `ARR Contrato Preventivo (CLP)`, `% Cumplimiento Checklist Puesta en Marcha`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta *Suministro Equipos HVAC (BTU recomendados)*, *Kit Instalación / Cañería Cobre*, *Cuadrilla Técnica Certificada*, y *Plan de Mantención Preventiva Anual/Trimestral*.

---

### 2.8 Consultoras (TI, RR.HH., Finanzas) y Estudios Jurídicos (`consultoria_juridico`)
* **Módulo Especialista:** `Bolsa de Horas & UF`
* **Competidores Globales:**
  * **Clio:** Estándar mundial legaltech. *Debilidad:* Contabilidad fiduciaria IOLTA de EE. UU./UK; desalineada con SII y UF chilena.
  * **BigTime / Harvest:** Gran tracking de horas, pero sin soporte nativo de contratos en UF ni separación tributaria de gastos notariales/CBR exentos (Ley 21.420).
* **Realidad Chile / LatAm:** **Lemontech (TimeBillingX / LemonSuite)** es el líder indiscutido en estudios jurídicos grandes en LatAm, con integración judicial (*CaseTracking*). Sin embargo, para **consultoras boutique (TI, Finanzas, RR.HH.) y estudios medianos**, su estructura de licencias y foco puramente legal deja un espacio enorme para un control ágil de **bolsas de horas en UF, mezcla Senior/Analista y alertas de sobrecumo**.
* **Brechas Operativas que FIGURA Resuelve:**
  * **Erosión de Tarifa Efectiva:** Cuando un Socio o Consultor Senior absorbe horas de ejecución que debían hacer Analistas, destruyendo el margen de un retainer fijo en UF.
  * **Horas No Facturadas (Unbilled Scope):** Exceder la bolsa mensual contratada sin alerta temprana para renegociar o facturar adicional.
  * **Confusión Tributaria:** Mezclar honorarios afectos a IVA (o exentos bajo Ley 21.420 si es Sociedad de Profesionales) con reembolsos de notaría/CBR sin IVA.
* **Fórmulas de Alto ROI y KPIs:**
  * **Burn-Rate de Bolsa Mensual (%):**
    $$\text{Burn\_Rate\%} = \frac{\text{Horas\_Consumidas\_Mes}}{\text{Horas\_Contratadas\_Bolsa}} \times 100$$
    *(Umbrales de alerta: `> 80%` Preventivo, `> 100%` Exceso Facturable / Scope Alert).*
  * **Tarifa Promedio Ponderada (Blended Rate) Realizada (UF/h):**
    $$\text{Blended\_Rate\_Realizada\_UF} = \frac{\text{Fee\_Mensual\_UF}}{\text{Horas\_Reales\_Totales}}$$
  * **Tasa de Realización (Realization Rate):**
    $$\text{Realization\_Rate\%} = \frac{\text{Fee\_Facturable\_UF}}{\sum (\text{Horas\_Rol}_r \times \text{Tarifa\_Lista\_UF}_r)} \times 100$$
  * **Margen Directo del Retainer (en CLP o UF):**
    $$\text{Margen\_Retainer\%} = \frac{\text{Fee\_UF} \times \text{UF\_CLP} - \sum (\text{Horas\_Rol}_r \times \text{Costo\_HH\_Rol}_r)}{\text{Fee\_UF} \times \text{UF\_CLP}} \times 100$$
  * **KPIs Clave:** `Burn-Rate (%)`, `Realization Rate (%)`, `Blended Rate Realizada (UF/h)`, `Exceso de Horas sin Facturar (UF/CLP)`, `Leverage Ratio (Horas Analista / Horas Socio)`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta *Retainer Mensual / Bolsa de Horas (convertido de UF a CLP)*, *Horas Adicionales Fuera de Alcance (si Burn-Rate > 100%)*, y *Gastos Reembolsables Notaría/CBR (exentos de IVA)*.

---

### 2.9 Turismo Corporativo, MICE y Agencias a Medida (`turismo_mice`)
* **Módulo Especialista:** `Rooming & Liquidación PAX`
* **Competidores Globales:**
  * **Tourplan / Lemax:** Sistemas enterprise de registro para grandes DMCs. *Debilidad:* Implementaciones de 6 a 12 meses, costo elevado y necesidad de middleware local para SII.
  * **Cvent:** Líder en registro de congresos y sourcing de hoteles, pero no liquida costos terrestres de operadores locales.
  * **Travefy:** Hermosos itinerarios para asesores individuales, sin motor de liquidación de márgenes grupales ni prorrateo de liberados.
* **Realidad Chile / LatAm:** *TOOGO* y *Ezus* ofrecen agilidad intermedia, pero en Chile el dolor más crítico de agencias MICE y DMCs (inbound corporativo) es **calcular el prorrateo exacto por pasajero pagado cuando hay Tour Leaders liberados (TC)** y **simular correctamente la diferencia tributaria entre clientes nacionales (afectos a IVA 19%) y turistas/empresas extranjeras (Factura de Exportación Exenta de IVA — Art. 12 Letra E N°17 D.L. 825)**.
* **Brechas Operativas que FIGURA Resuelve:**
  * Olvidar prorratear el alojamiento y comidas del Tour Leader (TC) y chofer/guía entre los PAX pagados.
  * Errores en asignación de habitaciones (Single vs. Double vs. Triple) donde el suplemento Single no cubre el costo real de la habitación.
  * Pérdida de competitividad en licitaciones internacionales por cobrar IVA indebidamente a grupos extranjeros elegibles para exportación de servicios turísticos.
* **Fórmulas de Alto ROI y KPIs:**
  * **Habitaciones Requeridas y Costo Hotelero Total:**
    $$\text{Hab\_Total} = N_{\text{SGL}} + N_{\text{DBL}} + N_{\text{TPL}} + N_{\text{TC\_Liberados}}$$
    $$\text{Costo\_Hotel\_Grupo} = \text{Noches} \times \left(N_{\text{SGL}} \cdot C_{\text{SGL}} + N_{\text{DBL}} \cdot C_{\text{DBL}} + N_{\text{TPL}} \cdot C_{\text{TPL}} + N_{\text{TC}} \cdot C_{\text{SGL}}\right)$$
  * **Prorrateo de Costos Fijos Grupales + Liberados por PAX Pagado:**
    $$\text{Costo\_Fijo\_Por\_PAX} = \frac{\text{Buses\_Vans} + \text{Guías\_Bilingües} + \text{Salones\_MICE} + \text{Costo\_Total\_TC\_Liberados}}{\text{PAX\_Pagados}}$$
  * **Costo Total por PAX según Base de Ocupación (ej. Base Doble):**
    $$\text{Costo\_PAX\_DBL} = \left(\frac{C_{\text{DBL}}}{2} \times \text{Noches}\right) + \text{Tours\_Comidas\_PAX} + \text{Costo\_Fijo\_Por\_PAX}$$
  * **Suplemento Single (Diferencial Real):**
    $$\text{Suplemento\_SGL} = \left(C_{\text{SGL}} - \frac{C_{\text{DBL}}}{2}\right) \times \text{Noches} \times \frac{1}{1 - \text{Margen\_Objetivo}}$$
  * **Simulador Tributario Chile (Nacional IVA 19% vs. Exportación Exenta USD):**
    * *Cliente Nacional:* $\text{Precio\_Final\_CLP} = \text{Venta\_Neta\_CLP} \times 1.19$ (recupera IVA Crédito de proveedores).
    * *Exportación Turística (Art. 12 E N°17):* $\text{Precio\_Final\_USD} = \frac{\text{Venta\_Neta\_CLP}}{\text{Tipo\_Cambio\_USD}}$ (Exento de IVA Débito; hoteles y servicios turísticos a extranjeros no residentes sin domicilio en Chile).
  * **KPIs Clave:** `Costo Neto por PAX (SGL/DBL/TPL)`, `Incidencia Costo TC Liberado por PAX`, `Margen Total del Grupo (CLP/USD)`, `Ahorro Fiscal Exportación vs. Nacional`.
* **Empuje 1-Click a Cotización (`event_items`):** Inserta *Alojamiento Hotelería (desglosado por base SGL/DBL/TPL)*, *Traslados & Guías (prorrateados)*, *Experiencias / Tours PAX*, y respeta el flag `aplicaIvaVenta` según régimen Nacional vs. Exportación.

---

## 3. Referencia Transversal de Ingeniería Financiera y Tributaria (Chile SII)

Todas las calculadoras de `/especialidad` y el motor de cotización deben respetar estas constantes y fórmulas maestras:

| Concepto | Fórmula / Constante Chile | Regla de Implementación |
|---|---|---|
| **Extracción IVA Crédito (19%)** | $\text{Neto} = \text{Bruto} / 1.19$ | Todo insumo con factura ingresa al costeo en **Neto** para no inflar artificialmente el costo. |
| **Retención Boleta Honorarios (Ley 21.133)** | Tasa vigente: **15,25%** (2026) | Si se pacta líquido: $\text{Costo\_Empresa} = \text{Líquido} / 0.8475$. Retención a pagar en F29 = $\text{Bruto} \times 0.1525$. |
| **Margen vs. Markup** | $\text{Margen} = \frac{\text{Venta} - \text{Costo}}{\text{Venta}}$ | Para fijar precio desde un margen objetivo $m$: $\text{Precio\_Neto} = \frac{\text{Costo}}{1 - m}$ (nunca $\text{Costo} \times (1 + m)$). |
| **Conversión UF / USD** | $\text{CLP} = \text{Monto\_UF} \times \text{Valor\_UF}$ | Permitir sobrescribir tipo de cambio referencial en cada simulador para proteger márgenes ante volatilidad. |
| **Empuje a `event_items`** | `cantidad`, `costo`, `ganancia`, `tipo_doc_costo`, `aplicaIvaVenta` | Cada módulo especialista debe mapear su salida a partidas limpias listas para PDF ejecutivo y Portal `/q`. |
