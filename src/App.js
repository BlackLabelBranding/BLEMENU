import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

const FALLBACK_LOGO =
  "https://xopcttkrmjvwdddawdaa.supabase.co/storage/v1/object/public/Website%20Photos/blacklabelpinklogo.png";

const DEFAULT_ACCENT = "#ff0a8a";
const ORDER_TABLE = "hospitality_order_requests";

function getSlugFromPath() {
  if (typeof window === "undefined") return "";
  const parts = window.location.pathname.split("/").filter(Boolean);
  return parts[0] || "";
}

function getArtistLogo(artist) {
  if (!artist) return FALLBACK_LOGO;

  return (
    artist.logo_url ||
    artist.profile_photo ||
    artist.image_url ||
    artist.photo_url ||
    artist.avatar_url ||
    artist.press_photo_url ||
    artist.band_logo_url ||
    FALLBACK_LOGO
  );
}

function getArtistBackground(artist) {
  if (!artist) return "";

  return (
    artist.background_url ||
    artist.banner_url ||
    artist.cover_url ||
    artist.header_image_url ||
    artist.hero_image_url ||
    artist.press_photo_url ||
    artist.profile_photo ||
    ""
  );
}

function venueLabel(venue) {
  if (!venue) return "Venue TBD";
  return [venue.name, venue.city, venue.state].filter(Boolean).join(" • ");
}

function groupEventItems(rows = []) {
  const sections = {};

  rows
    .filter((row) => row?.is_available !== false && row?.hospitality_menu_items?.is_active !== false)
    .map((row) => row.hospitality_menu_items)
    .filter(Boolean)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .forEach((item) => {
      const section = item.section || "Menu";
      if (!sections[section]) sections[section] = [];
      sections[section].push(item);
    });

  return Object.entries(sections).map(([title, items]) => ({ title, items }));
}

async function fetchEvent(slug) {
  const selectQuery = `
    *,
    hospitality_menu_sources(*),
    hospitality_event_menu_items(
      id,
      is_available,
      hospitality_menu_items(*)
    )
  `;

  let { data, error } = await supabase
    .from("hospitality_events")
    .select(selectQuery)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!data && !error) {
    const response = await supabase
      .from("hospitality_events")
      .select(selectQuery)
      .eq("public_token", slug)
      .eq("is_active", true)
      .maybeSingle();

    data = response.data;
    error = response.error;
  }

  if (error || !data) return { data, error };

  const [venueResp, artistResp] = await Promise.all([
    data.source_venue_id
      ? supabase.from("venues").select("*").eq("id", data.source_venue_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.artist_id
      ? supabase.from("artists").select("*").eq("id", data.artist_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  return {
    data: {
      ...data,
      venue: venueResp.data || null,
      artist: artistResp.data || null,
    },
    error: venueResp.error || artistResp.error || null,
  };
}

function LoadingScreen() {
  return (
    <div className="page-shell center-screen">
      <div className="status-card">
        <p className="eyebrow">Black Label VIP</p>
        <h1>Loading Menu</h1>
        <p>Pulling the event menu from the Hub.</p>
      </div>
    </div>
  );
}

function MissingSlugScreen() {
  return (
    <div className="page-shell center-screen">
      <div className="status-card">
        <img className="status-logo" src={FALLBACK_LOGO} alt="Black Label VIP" />
        <p className="eyebrow">Black Label VIP</p>
        <h1>Menu Link Needed</h1>
        <p>Use a public menu link like menu.blacklabelvip.app/your-event-slug.</p>
      </div>
    </div>
  );
}

function ErrorScreen({ message }) {
  return (
    <div className="page-shell center-screen">
      <div className="status-card">
        <img className="status-logo" src={FALLBACK_LOGO} alt="Black Label VIP" />
        <p className="eyebrow">Black Label VIP</p>
        <h1>Menu Not Found</h1>
        <p>{message || "This menu link is not active or does not exist."}</p>
      </div>
    </div>
  );
}

function App() {
  const slug = getSlugFromPath();

  const [eventConfig, setEventConfig] = useState(null);
  const [loading, setLoading] = useState(Boolean(slug));
  const [error, setError] = useState("");

  const [selectedBySection, setSelectedBySection] = useState({});
  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "",
    seatOrPickupLocation: "",
    notes: "",
  });
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadEvent() {
      if (!slug) return;

      setLoading(true);
      setError("");

      const { data, error: fetchError } = await fetchEvent(slug);

      setLoading(false);

      if (fetchError) {
        setError(fetchError.message || "Unable to load this menu.");
        return;
      }

      if (!data) {
        setError("This menu link is not active or does not exist.");
        return;
      }

      setEventConfig(data);
    }

    loadEvent();
  }, [slug]);

  const sections = useMemo(
    () => groupEventItems(eventConfig?.hospitality_event_menu_items || []),
    [eventConfig]
  );

  const artist = eventConfig?.artist || null;
  const venue = eventConfig?.venue || null;
  const menuSource = eventConfig?.hospitality_menu_sources || null;
  const accent = eventConfig?.accent_color || DEFAULT_ACCENT;
  const logoUrl = eventConfig?.logo_url || getArtistLogo(artist);
  const backgroundUrl = eventConfig?.background_url || getArtistBackground(artist);

  const selectedLabels = useMemo(() => {
    return Object.entries(selectedBySection).map(([sectionTitle, itemId]) => {
      const section = sections.find((entry) => entry.title === sectionTitle);
      const item = section?.items.find((entry) => entry.id === itemId);
      return item ? `${sectionTitle}: ${item.title}` : `${sectionTitle}: ${itemId}`;
    });
  }, [sections, selectedBySection]);

  function toggleItem(sectionTitle, itemId) {
    setSelectedBySection((current) => {
      if (current[sectionTitle] === itemId) {
        const next = { ...current };
        delete next[sectionTitle];
        return next;
      }

      return {
        ...current,
        [sectionTitle]: itemId,
      };
    });

    setStatus("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.customerName.trim() || !form.customerPhone.trim()) {
      setStatus("Name and phone are required.");
      return;
    }

    if (!selectedLabels.length) {
      setStatus("Pick at least one item before you submit.");
      return;
    }

    const itemsJson = Object.entries(selectedBySection).map(([sectionTitle, itemId]) => {
      const section = sections.find((entry) => entry.title === sectionTitle);
      const item = section?.items.find((entry) => entry.id === itemId);

      return {
        section_name: sectionTitle,
        item_id: itemId,
        title: item?.title || itemId,
        quantity: 1,
      };
    });

    const payload = {
      event_slug: eventConfig.slug,
      event_title: eventConfig.title,
      venue_label: venue?.name || null,
      public_link_token: eventConfig.public_token || eventConfig.slug,
      customer_name: form.customerName.trim(),
      customer_phone: form.customerPhone.trim(),
      seat_or_pickup_location: form.seatOrPickupLocation.trim() || null,
      notes: form.notes.trim() || null,
      items_json: itemsJson,
      selection_count: itemsJson.length,
      request_payload: {
        event_id: eventConfig.id,
        artist_id: eventConfig.artist_id,
        source_venue_id: eventConfig.source_venue_id,
        menu_source_id: eventConfig.menu_source_id,
        experience_type: eventConfig.experience_type,
        selected_labels: selectedLabels,
        form: {
          customer_name: form.customerName.trim(),
          customer_phone: form.customerPhone.trim(),
          seat_or_pickup_location: form.seatOrPickupLocation.trim() || null,
          notes: form.notes.trim() || null,
        },
      },
      submission_source: "menu.blacklabelvip.app",
      status: "submitted",
      pdf_status: "pending",
    };

    setSubmitting(true);
    setStatus("Submitting your order...");

    const { error: submitError } = await supabase.from(ORDER_TABLE).insert(payload);

    setSubmitting(false);

    if (submitError) {
      setStatus(submitError.message || "Order submission failed.");
      return;
    }

    setSelectedBySection({});
    setForm({
      customerName: "",
      customerPhone: "",
      seatOrPickupLocation: "",
      notes: "",
    });
    setStatus("Order submitted. Black Label VIP has received it.");
  }

  if (!slug) return <MissingSlugScreen />;
  if (loading) return <LoadingScreen />;
  if (error || !eventConfig) return <ErrorScreen message={error} />;

  return (
    <div className="page-shell" style={{ "--accent": accent }}>
      <header
        className="hero"
        id="top"
        style={{
          backgroundImage: backgroundUrl
            ? `linear-gradient(112deg, rgba(5,5,5,.96), rgba(5,5,5,.72), rgba(0,0,0,.66)), url(${backgroundUrl})`
            : undefined,
        }}
      >
        <div className="hero-backdrop" />
        <nav className="site-nav">
          <div className="nav-spacer" aria-hidden="true" />
          <a className="nav-link" href="#menu">
            Order Now
          </a>
        </nav>

        <div className="hero-copy">
          <img className="hero-logo" src={logoUrl} alt={eventConfig.band_name || eventConfig.title} />
          <p className="eyebrow">{String(eventConfig.experience_type || "VIP Menu").replaceAll("_", " ")}</p>
          <h1>{eventConfig.title}</h1>
          <p className="hero-text">
            {artist?.name || eventConfig.band_name || "Black Label VIP"} • {venueLabel(venue)}
          </p>
          <a className="hero-cta" href="#menu">
            Build Your Order
          </a>
        </div>
      </header>

      <main className="order-page" id="menu">
        <section className="menu-intro">
          <p className="eyebrow">{menuSource?.name || "Menu"}</p>
          <h2>Check what you want.</h2>
          <p>
            Choose your items and submit your order directly to Black Label VIP.
          </p>
        </section>

        {sections.length === 0 ? (
          <section className="empty-menu">
            <h2>No menu items attached yet.</h2>
            <p>This event is active, but the Hub has not attached any menu items to it.</p>
          </section>
        ) : (
          <form className="order-layout" onSubmit={handleSubmit}>
            <div className="menu-grid">
              {sections.map((section) => (
                <section className="menu-section" key={section.title}>
                  <h3>{section.title}</h3>
                  <div className="check-list">
                    {section.items.map((item) => {
                      const checked = selectedBySection[section.title] === item.id;

                      return (
                        <label className={`menu-option${checked ? " is-checked" : ""}`} key={item.id}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(section.title, item.id)}
                          />
                          <span className="checkmark" aria-hidden="true" />
                          <span className="option-text">{item.title}</span>
                          {item.description ? (
                            <span className="option-description">{item.description}</span>
                          ) : null}
                        </label>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <aside className="submit-rail">
              <p className="eyebrow">Selected</p>
              <h3>{selectedLabels.length} item{selectedLabels.length === 1 ? "" : "s"}</h3>
              <p className="selected-items">
                {selectedLabels.length ? selectedLabels.join(", ") : "No items selected yet."}
              </p>

              <div className="customer-fields">
                <label>
                  <span>Name</span>
                  <input
                    value={form.customerName}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, customerName: event.target.value }))
                    }
                    placeholder="Your name"
                  />
                </label>
                <label>
                  <span>Phone</span>
                  <input
                    value={form.customerPhone}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, customerPhone: event.target.value }))
                    }
                    placeholder="Phone number"
                  />
                </label>
                <label>
                  <span>Seat / Pickup</span>
                  <input
                    value={form.seatOrPickupLocation}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        seatOrPickupLocation: event.target.value,
                      }))
                    }
                    placeholder="VIP table, green room, bar, etc."
                  />
                </label>
                <label>
                  <span>Notes</span>
                  <textarea
                    value={form.notes}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, notes: event.target.value }))
                    }
                    placeholder="Allergies, sauces, delivery notes..."
                  />
                </label>
              </div>

              <button className="submit-button" type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Order"}
              </button>
              <p className="form-status" role="status" aria-live="polite">
                {status}
              </p>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}

export default App;
