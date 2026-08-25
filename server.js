const { io } = require("socket.io-client");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors()); 

let sonFiyatlar = {};
let sonGuncellemeSaati = "";

const socket = io("wss://hrmsocketonly.haremaltin.com", {
    transports: ["websocket"]
});

socket.on("connect", () => {
    console.log("Harem Altin sistemine baglanildi.");
});

socket.on("price_changed", (gelenVeri) => {
    if (gelenVeri && gelenVeri.data) {
        sonFiyatlar = { ...sonFiyatlar, ...gelenVeri.data };
        sonGuncellemeSaati = new Date().toISOString();
    }
});

socket.on("disconnect", () => {
    console.log("Harem Altin baglantisi koptu, tekrar deneniyor...");
});

app.get("/canli-veri", (req, res) => {
    if (Object.keys(sonFiyatlar).length === 0) {
        return res.status(503).json({ error: "Veri henuz hazir degil, lutfen bekleyin." });
    }
    
    res.json({
        sunucu_saati: sonGuncellemeSaati,
        fiyatlar: sonFiyatlar
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Ara sunucu aktif. Port: ${PORT}`);
});
