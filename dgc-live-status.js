(() => {
    "use strict";

    if (window.DGCStatus) return;

    const statuses = {
        open: ["COURSE OPEN", "text-green-400"],
        closed: ["COURSE CLOSED", "text-red-400"],
        frost: ["FROST DELAY", "text-yellow-400"],
        "temporary-greens": ["TEMPORARY GREENS", "text-orange-400"],
        "preferred-lies": ["PREFERRED LIES", "text-blue-400"],
        maintenance: ["COURSE MAINTENANCE", "text-gray-300"],
        unknown: ["STATUS UNKNOWN", "text-gray-400"]
    };

    let statusBusy = false;
    let weatherBusy = false;
    let started = false;

    async function getJson(url) {
        const controller = new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            10000
        );

        try {
            const response = await fetch(url, {
                cache: "no-store",
                signal: controller.signal
            });

            if (!response.ok) {
                throw new Error("Service unavailable");
            }

            return await response.json();
        } finally {
            clearTimeout(timeout);
        }
    }

    function renderStatus(status) {
        const el = document.getElementById("course-status");
        if (!el) return;

        const entry = Object.hasOwn(statuses, status)
            ? statuses[status]
            : statuses.unknown;

        el.textContent = entry[0];
        el.className = "font-bold uppercase " + entry[1];
    }

    async function refreshStatus() {
        if (statusBusy) return;
        if (!document.getElementById("course-status")) return;

        statusBusy = true;

        try {
            const data = await getJson("/api/course-status");
            renderStatus(data.error ? "unknown" : data.status);
        } catch {
            renderStatus("unknown");
        } finally {
            statusBusy = false;
        }
    }

    async function refreshWeather() {
        const el = document.getElementById("weather");
        if (!el || weatherBusy) return;

        weatherBusy = true;

        try {
            const data = await getJson("/api/weather");

            if (data.error || typeof data.temp !== "number" ||
                !Number.isFinite(data.temp)) {
                throw new Error("Invalid temperature");
            }

            el.textContent =
                "Dudley: " + Math.round(data.temp) + "\u00B0C";
        } catch {
            el.textContent = "Dudley: --\u00B0C";
        } finally {
            weatherBusy = false;
        }
    }

    function updateClock() {
        const now = new Date();
        const clock = document.getElementById("live-clock");
        const year = document.getElementById("year");

        if (clock) {
            clock.textContent = now.toLocaleString("en-GB", {
                timeZone: "Europe/London",
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false
            });
        }

        if (year) {
            year.textContent = new Intl.DateTimeFormat("en-GB", {
                timeZone: "Europe/London",
                year: "numeric"
            }).format(now);
        }
    }

    function start() {
        if (started) return;
        started = true;

        renderStatus("unknown");
        updateClock();
        refreshStatus();
        refreshWeather();

        setInterval(updateClock, 1000);
        setInterval(refreshStatus, 60000);
        setInterval(refreshWeather, 300000);

        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) {
                updateClock();
                refreshStatus();
                refreshWeather();
            }
        });
    }

    window.DGCStatus = {
        refreshStatus,
        refreshWeather,
        updateClock
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }
})();