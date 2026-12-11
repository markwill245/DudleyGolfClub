export function calculateCourseStatus(now, manualStatus = "automatic") {

    const allowed = new Set([
        "automatic",
        "open",
        "closed",
        "frost",
        "temporary-greens",
        "preferred-lies",
        "maintenance"
    ]);

    if (!allowed.has(manualStatus)) {
        throw new Error("Unrecognised course status");
    }

    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/London",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZoneName: "longOffset"
    }).formatToParts(now);

    const values = Object.fromEntries(
        parts.map(part => [part.type, part.value])
    );

    const summer = values.timeZoneName === "GMT+01:00";

    const minutes =
        Number(values.hour) * 60 + Number(values.minute);

    const opening = summer ? 420 : 480;
    const closing = summer ? 1140 : 1072;

    const automaticStatus =
        minutes >= opening && minutes < closing
            ? "open"
            : "closed";

    return {
        status: manualStatus === "automatic"
            ? automaticStatus
            : manualStatus,
        time: `${values.hour}:${values.minute}`,
        season: summer ? "summer" : "winter",
        openingTime: summer ? "07:00" : "08:00",
        closingTime: summer ? "19:00" : "17:52",
        timeZone: "Europe/London"
    };
}
function statusResponse(body) {
    return Response.json(body, {
        headers: {
            "Cache-Control": "no-store, max-age=0"
        }
    });
}
export async function onRequestGet(context) {
    try {
        const query = `*[_type == "clubSettings" && _id == "clubSettings"][0]{
            courseStatus,
            showNotice,
            clubNotice,
            competitionNotice,
            eventsNotice,
            visitorsNotice
        }`;

        const sanityUrl =
            "https://c54r3a5t.api.sanity.io/v2024-03-01/data/query/production?query=" +
            encodeURIComponent(query);

        const sanityResponse = await fetch(sanityUrl);

        if (!sanityResponse.ok) {
            throw new Error(`Sanity query failed: ${sanityResponse.status}`);
        }

        const sanityData = await sanityResponse.json();
        const settings = sanityData?.result; if (!settings) throw new Error("Club settings unavailable");
        const sanityStatus = settings.courseStatus || "automatic";

        const calculated = calculateCourseStatus(new Date(), sanityStatus);

        return statusResponse({
            ...calculated,

            source: "sanity",
            sanityStatus,
            notices: {
                showNotice: settings.showNotice || false,
                clubNotice: settings.clubNotice || "",
                competitionNotice: settings.competitionNotice || "",
                eventsNotice: settings.eventsNotice || "",
                visitorsNotice: settings.visitorsNotice || ""
            }
        });

    } catch (error) {
        return statusResponse({
            status: "unknown",
            error: "Sanity status failed",
            details: error.message,
            notices: {
                showNotice: false,
                clubNotice: "",
                competitionNotice: "",
                eventsNotice: "",
                visitorsNotice: ""
            }
        });
    }
}
