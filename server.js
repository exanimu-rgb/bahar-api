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

const SOKET_HEDEF = "wss://hrmsocketonly.haremaltin.com";

const socket = io(SOKET_HEDEF, {
    transports: ["websocket"],
    reconnection: true,
    reconnectionDelay: 2000,
    extraHeaders: {
        "Origin": "https://www.haremaltin.com",
        "Accept-Language": "tr,en-US;q=0.9,en;q=0.8",
        "Cache-Control": "no-cache",
        "Pragma": "no-cache",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36"
    }
});

socket.on("connect", () => {
    console.log("Canli akis kanalina baglanildi.");
});

socket.on("connect_error", (err) => {
    console.log("Canli akis baglanti hatasi:", err.message);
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

socket.on("disconnect", (sebep) => {
    console.log("Canli akis baglantisi koptu:", sebep);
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
