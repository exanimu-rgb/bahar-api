const { io } = require("socket.io-client");
const express = require("express");
const cors = require("cors");
const https = require("https");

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
const YEDEK_KAYNAK = "https://www.haremaltin.com/dashboard/ajax/getPrices";

function fiyatlariIsle(kaynakNesne) {
    if (!kaynakNesne || typeof kaynakNesne !== "object") return false;

    let guncellendi = false;
    IZLENEN_KODLAR.forEach((kod) => {
        const kalem = kaynakNesne[kod];
        if (kalem && kalem.alis !== undefined && kalem.satis !== undefined) {
            const yeniAlis = kalem.alis;
            const yeniSatis = kalem.satis;

            if (
                !sonFiyatlar[kod] ||
                sonFiyatlar[kod].alis !== yeniAlis ||
                sonFiyatlar[kod].satis !== yeniSatis
            ) {
                sonFiyatlar[kod] = {
                    alis: yeniAlis,
                    satis: yeniSatis
                };
                guncellendi = true;
            }
        }
    });

    if (guncellendi) {
        sonGuncellemeSaati = new Date().toISOString();
    }
    return guncellendi;
}

function yedekVeriCek() {
    const req = https.get(
        YEDEK_KAYNAK,
        {
            headers: {
                "User-Agent": "Mozilla/5.0",
                "Accept": "application/json, text/plain, */*"
            },
            timeout: 8000
        },
        (res) => {
            let hamVeri = "";
            res.on("data", (parca) => {
                hamVeri += parca;
            });
            res.on("end", () => {
                if (res.statusCode !== 200) {
                    console.log(`Yedek kaynak yanit kodu: ${res.statusCode}`);
                    return;
                }
                try {
                    const parsed = JSON.parse(hamVeri);
                    const veriPaketi = parsed && parsed.data ? parsed.data : parsed;
                    if (fiyatlariIsle(veriPaketi)) {
                        console.log("Piyasa verileri yedek kanaldan guncellendi.");
                    }
                } catch (err) {
                    console.log("Yedek veri ayrastirma hatasi.");
                }
            });
        }
    );

    req.on("error", (err) => {
        console.log("Yedek kanal baglanti hatasi:", err.message);
    });

    req.on("timeout", () => {
        req.destroy();
        console.log("Yedek kanal zaman asimina ugradi.");
    });
}

const socket = io(SOKET_HEDEF, {
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 2000,
    extraHeaders: {
        "User-Agent": "Mozilla/5.0"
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
        if (fiyatlariIsle(gelenVeri.data)) {
            console.log("Canli akistan yeni fiyatlar alindi.");
        }
    }
});

socket.on("disconnect", (sebep) => {
    console.log("Canli akis baglantisi koptu:", sebep);
});

app.get("/canli-veri", (req, res) => {
    if (Object.keys(sonFiyatlar).length === 0) {
        yedekVeriCek();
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
    yedekVeriCek();
    setInterval(yedekVeriCek, 10000);
});
