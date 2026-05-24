# SoundWave 🎵 — Reproductor de música local

Reproductor tipo Spotify para correr en un servidor Ubuntu.

## Estructura del proyecto

```
musicapp/
├── server.js          ← Backend (Node.js + Express)
├── package.json
├── soundwave.service  ← Servicio systemd (auto-inicio)
├── uploads/           ← Aquí se guardan las canciones (se crea automáticamente)
└── public/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

---

## Pasos de instalación en Ubuntu Server

### 1. Instalar Node.js (versión 20 LTS)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # debe mostrar v20.x.x
```

### 2. Copiar el proyecto al servidor

```bash
# Opción A: desde tu PC por SSH
scp -r ./musicapp usuario@IP_DEL_SERVIDOR:/var/www/

# Opción B: clonarlo de GitHub (si lo suben ahí)
sudo apt install git -y
git clone https://github.com/tu-usuario/musicapp.git /var/www/musicapp
```

### 3. Instalar dependencias

```bash
cd /var/www/musicapp
npm install
```

### 4. Probar manualmente

```bash
node server.js
# Deberías ver: 🎵 Servidor corriendo en http://localhost:3000
```

Abre el navegador en otra PC de la red y entra a:
`http://IP_DEL_SERVIDOR:3000`

---

### 5. Configurar inicio automático con systemd

```bash
# Copiar el archivo de servicio
sudo cp soundwave.service /etc/systemd/system/

# Dar permisos al usuario www-data sobre el proyecto
sudo chown -R www-data:www-data /var/www/musicapp

# Habilitar e iniciar el servicio
sudo systemctl daemon-reload
sudo systemctl enable soundwave
sudo systemctl start soundwave

# Verificar que esté corriendo
sudo systemctl status soundwave
```

---

### 6. (Opcional) Abrir el puerto en el firewall

Si Ubuntu tiene `ufw` activado:

```bash
sudo ufw allow 3000/tcp
sudo ufw reload
```

---

### 7. (Opcional) Usar Nginx como proxy reverso

Instala Nginx y crea una configuración para servir la app en el puerto 80:

```bash
sudo apt install nginx -y
sudo nano /etc/nginx/sites-available/soundwave
```

Contenido del archivo:

```nginx
server {
    listen 80;
    server_name _;          # cambia por tu dominio o IP

    client_max_body_size 110M;   # permite subir archivos hasta 110 MB

    location / {
        proxy_pass         http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/soundwave /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
sudo ufw allow 'Nginx Full'
```

Ahora la app será accesible en `http://IP_DEL_SERVIDOR` (sin el :3000).

---

## Uso de la app

| Acción | Cómo |
|--------|------|
| Subir música | Pestaña "Subir música" → arrastra MP3/WAV/FLAC o selecciona archivo |
| Reproducir | Clic en cualquier canción de la biblioteca |
| Pausa/Play | Botón central del reproductor o barra espaciadora |
| Adelantar/Retroceder | Flechas ← → del teclado (±10 seg) |
| Aleatorio | Botón shuffle (⇄) |
| Repetir | Botón repeat (↺) |
| Eliminar | Hover sobre una canción → ícono de basura |
| Buscar | Barra de búsqueda en la parte superior derecha |

---

## Dependencias

| Paquete | Uso |
|---------|-----|
| express | Servidor web y API REST |
| multer | Manejo de subida de archivos |
| music-metadata | Lectura de metadatos de audio (título, artista, duración) |

---

## Notas

- Las canciones se guardan en `uploads/`. Haz respaldos de esa carpeta.
- El servidor lee metadatos ID3 automáticamente. Si el archivo no tiene metadatos, usa el nombre del archivo como título.
- Formatos soportados: MP3, OGG, WAV, FLAC, AAC.
- Tamaño máximo por archivo: 100 MB (configurable en `server.js`).
