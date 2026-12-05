# Receptor de comandas Ichiban para Windows

Este programa consulta la cola protegida de Cloudflare y envía comandas a una impresora térmica USB compatible con ESC/POS.

## Requisitos

- Windows 11
- Python 3 instalado
- Controlador de la impresora instalado y una página de prueba correcta
- Impresora visible en Windows como `POS 58`
- Secreto `PRINT_TOKEN` configurado en Cloudflare Pages (entorno Production)

## Instalación

En el notebook, abre PowerShell en esta carpeta y ejecuta:

```powershell
py -m pip install -r requirements.txt
```

Configura la misma clave secreta que guardaste en Cloudflare:

```powershell
[Environment]::SetEnvironmentVariable("ICHIBAN_PRINT_TOKEN", "PEGA_AQUI_LA_CLAVE", "User")
[Environment]::SetEnvironmentVariable("ICHIBAN_PRINTER_NAME", "POS 58", "User")
```

Cierra y vuelve a abrir PowerShell para que Windows cargue las variables. Ejecuta `iniciar_ichiban.bat`.

No guardes la clave en GitHub ni la compartas por WhatsApp. El archivo local `ichiban_print_state.sqlite3` registra las comandas ya impresas para evitar repetirlas si se pierde la confirmación de red.

## Importante

El agente debe permanecer ejecutándose y el notebook encendido/conectado a Internet. La cola conserva pedidos pendientes si el notebook está desconectado. La impresión térmica y la confirmación de recepción son dos pasos distintos; como con cualquier impresora física, un corte de energía justo durante la impresión puede requerir revisar la comanda antes de reintentar.
