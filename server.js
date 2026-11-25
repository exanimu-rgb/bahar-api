const { io } = require("socket.io-client");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());

let sonFiyatlar = {};
let sonGuncellemeSaati = "";

const IZLENEN_KODLAR = [
    "KULCEALTIN",
    "AYAR22",
    "CEYREK_YENI",
    "YARIM_YENI",
    "TEK_YENI",
    "ATA_YENI"
];

const socket = io("wss://hrmsocketonly.haremaltin.com", {
    transports: ["websocket"]
});

socket.on("connect", () => {
    console.log("Piyasa veri sistemine baglanildi.");
});

socket.on("price_changed", (gelenVeri) => {
    if (gelenVeri && gelenVeri.data) {
        let guncellendi = false;

        IZLENEN_KODLAR.forEach((kod) => {
            if (gelenVeri.data[kod]) {
                sonFiyatlar[kod] = {
                    alis: gelenVeri.data[kod].alis,
                    satis: gelenVeri.data[kod].satis
                };
                guncellendi = true;
            }
        });

        if (guncellendi) {
            sonGuncellemeSaati = new Date().toISOString();
        }
    }
});

socket.on("disconnect", () => {
    console.log("Piyasa baglantisi koptu, sistem tekrar baglaniyor...");
});

app.get("/canli-veri", (req, res) => {
    if (Object.keys(sonFiyatlar).length === 0) {
        return res.status(503).json({ error: "Piyasa verileri hazirlaniyor, lutfen bekleyin." });
    }

    res.json({
        sunucu_saati: sonGuncellemeSaati,
        fiyatlar: sonFiyatlar
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Veri sunucusu aktif. Port: ${PORT}`);
});
