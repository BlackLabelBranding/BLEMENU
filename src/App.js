import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import "./index.css";

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL || import.meta?.env?.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY || import.meta?.env?.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const FALLBACK_LOGO =
  "https://xopcttkrmjvwdddawdaa.supabase.co/storage/v1/object/public/Website%20Photos/blacklabelpinklogo.png";
const DEFAULT_ACCENT = "#ff0a8a";
const ORDER_TABLE = "hospitality_order_requests";
const PARTY_MEMBERS_TABLE = "artist_party_members";
const PARTY_MEMBER_ORDERS_TABLE = "hospitality_member_orders";

const SINGLE_CHOICE_SECTIONS = new Set([
  "appetizers",
  "appetizer",
  "entrees",
  "entree",
  "meals",
  "meal",
  "sides",
  "side",
  "dessert",
  "desserts",
  "salads / wraps",
  "salads",
  "wraps",
  "pasta",
]);

const NON_MEAL_SECTIONS = new Set([
  "appetizers",
  "appetizer",
  "sides",
  "side",
  "dessert",
  "desserts",
  "build your own",
]);

const BUILD_YOUR_OWN_SECTION = "build your own";

const BUILD_YOUR_OWN_TOPPINGS = new Set([
  "cheddar cheese",
  "provolone",
  "bacon",
  "mushrooms",
  "jalapenos",
  "jalapeños",
  "banana peppers",
]);

function slugFromPath() {
  const raw = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (!raw || raw === "home" || raw === "index") return "";
  return raw.split("/")[0];
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function isMealSection(section) {
  return !NON_MEAL_SECTIONS.has(normalize(section));
}

function normalizeHexColor(value) {
  const input = String(value || "").trim();
  if (!input) return DEFAULT_ACCENT;

  const prefixed = input.startsWith("#") ? input : `#${input}`;
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(prefixed)) return DEFAULT_ACCENT;

  const hex = prefixed.slice(1);
  if (hex.length === 3) {
    return `#${hex
      .split("")
      .map((char) => `${char}${char}`)
      .join("")
      .toLowerCase()}`;
  }

  return prefixed.toLowerCase();
}

function hexToRgb(hex) {
  const normalized = normalizeHexColor(hex).slice(1);

  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function rgbaFromHex(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function darkenHex(hex, amount = 0.24) {
  const { r, g, b } = hexToRgb(hex);
  const ratio = Math.min(Math.max(amount, 0), 0.9);
  const shade = (channel) => Math.max(0, Math.round(channel * (1 - ratio)));

  return `#${[shade(r), shade(g), shade(b)]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
}

function titleCaseExperience(value) {
  return String(value || "hospitality")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function itemTitle(item) {
  return item?.title || item?.item_name || item?.name || "Untitled Item";
}

function itemSection(item) {
  return item?.section || item?.section_name || "Menu";
}

function itemDescription(item) {
  return item?.description || item?.details || "";
}

function itemSort(item) {
  return Number(item?.sort_order ?? item?.display_order ?? 9999);
}

function isBuildYourOwnSection(section) {
  return normalize(section) === BUILD_YOUR_OWN_SECTION;
}

function isBuildYourOwnTopping(item) {
  return BUILD_YOUR_OWN_TOPPINGS.has(normalize(itemTitle(item))) || item?.is_addon === true || item?.item_type === "addon";
}

function isBuildYourOwnBase(item) {
  const title = normalize(itemTitle(item));
  return title.includes("burger") || title.includes("chicken sandwich") || item?.item_type === "meal";
}

function getArtistLogo(artist, event) {
  return (
    event?.logo_url ||
    artist?.logo_url ||
    artist?.profile_photo ||
    artist?.image_url ||
    artist?.photo_url ||
    artist?.avatar_url ||
    artist?.press_photo_url ||
    artist?.band_logo_url ||
    FALLBACK_LOGO
  );
}

function getArtistBackground(artist, event) {
  return (
    event?.background_url ||
    artist?.background_url ||
    artist?.banner_url ||
    artist?.cover_url ||
    artist?.header_image_url ||
    artist?.hero_image_url ||
    artist?.press_photo_url ||
    artist?.profile_photo ||
    ""
  );
}

function getPickupLocation(member, event, venue) {
  return (
    member?.default_pickup_location ||
    event?.default_pickup_location ||
    event?.pickup_location ||
    venue?.name ||
    ""
  );
}

function sectionSelectionKey(section, item) {
  if (isMealSection(section)) return "__meal__";
  return item?.menu_source_id ? `${item.menu_source_id}::${section}` : section;
}

function groupMenuItemsBySource(items, menuSourcesById) {
  const grouped = new Map();

  items
    .filter(Boolean)
    .sort((a, b) => itemSort(a) - itemSort(b))
    .forEach((item) => {
      const sourceId = item.menu_source_id || "__unknown__";
      if (!grouped.has(sourceId)) {
        const source = menuSourcesById[sourceId] || null;
        grouped.set(sourceId, {
          sourceId,
          sourceName: source?.name || source?.partner_name || "Menu",
          sourcePartnerName: source?.partner_name || "",
          sections: {},
        });
      }

      const sourceGroup = grouped.get(sourceId);
      const section = itemSection(item);
      if (!sourceGroup.sections[section]) sourceGroup.sections[section] = [];
      sourceGroup.sections[section].push(item);
    });

  return Array.from(grouped.values()).sort((a, b) => a.sourceName.localeCompare(b.sourceName));
}

function selectedItemIds(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (value && typeof value === "object") {
    return Object.entries(value)
      .filter(([, checked]) => Boolean(checked))
      .map(([itemId]) => itemId);
  }
  return value ? [value] : [];
}

function findMenuItemByTitle(menuItemsById, title, sectionName = "") {
  const normalizedTitle = normalize(title);
  const normalizedSection = normalize(sectionName);

  return Object.values(menuItemsById).find((item) => {
    return normalize(itemTitle(item)) === normalizedTitle &&
      (!normalizedSection || normalize(itemSection(item)) === normalizedSection);
  }) || null;
}

function selectionEntries(selection, menuItemsById, menuSourcesById) {
  const entries = [];

  Object.values(selection?.bySection || {}).forEach((rawValue) => {
    selectedItemIds(rawValue).forEach((itemId) => {
      const item = menuItemsById[itemId];
      if (!item) return;
      const source = menuSourcesById[item.menu_source_id] || null;

      entries.push({
        sectionName: itemSection(item),
        itemId,
        title: itemTitle(item),
        menuSourceId: item.menu_source_id || null,
        menuSourceName: source?.name || source?.partner_name || null,
      });
    });
  });

  const buildYourOwn = selection?.buildYourOwn || {};

  if (buildYourOwn.base) {
    const item = findMenuItemByTitle(menuItemsById, buildYourOwn.base, "Build Your Own");
    const source = item?.menu_source_id ? menuSourcesById[item.menu_source_id] || null : null;

    entries.push({
      sectionName: "Build Your Own",
      itemId: item?.id || buildYourOwn.base,
      title: buildYourOwn.base,
      menuSourceId: item?.menu_source_id || null,
      menuSourceName: source?.name || source?.partner_name || null,
    });
  }

  Object.keys(buildYourOwn.toppings || {}).forEach((topping) => {
    if (!buildYourOwn.toppings?.[topping]) return;
    const item = findMenuItemByTitle(menuItemsById, topping, "Build Your Own");
    const source = item?.menu_source_id ? menuSourcesById[item.menu_source_id] || null : null;

    entries.push({
      sectionName: "Build Your Own",
      itemId: item?.id || topping,
      title: topping,
      menuSourceId: item?.menu_source_id || null,
      menuSourceName: source?.name || source?.partner_name || null,
    });
  });

  return entries;
}

function selectionLabels(selection, menuItemsById, menuSourcesById) {
  return selectionEntries(selection, menuItemsById, menuSourcesById).map(
    ({ sectionName, title, menuSourceName }) =>
      `${menuSourceName ? `${menuSourceName} • ` : ""}${sectionName}: ${title}`
  );
}

function buildItemsJson(selection, menuItemsById, menuSourcesById) {
  return selectionEntries(selection, menuItemsById, menuSourcesById).map(
    ({ sectionName, itemId, title, menuSourceId, menuSourceName }) => ({
      section_name: sectionName,
      item_id: itemId,
      title,
      quantity: 1,
      menu_source_id: menuSourceId,
      menu_source_name: menuSourceName,
    })
  );
}

function selectedCount(selection) {
  const sectionCount = Object.values(selection?.bySection || {}).reduce(
    (count, value) => count + selectedItemIds(value).length,
    0
  );
  const buildYourOwn = selection?.buildYourOwn || {};
  const toppingCount = Object.values(buildYourOwn.toppings || {}).filter(Boolean).length;

  return sectionCount + (buildYourOwn.base ? 1 : 0) + toppingCount;
}

function partyMemberLabel(member) {
  const meta = [member.instrument, member.role_title].filter(Boolean).join(" • ");
  return meta ? `${member.display_name} • ${meta}` : member.display_name;
}

function isDuplicateSubmissionError(error) {
  const message = String(error?.message || "");
  return error?.code === "23505" || message.toLowerCase().includes("duplicate");
}

async function fetchEvent(slug) {
  const selectQuery = `
    *,
    hospitality_menu_sources(*),
    hospitality_event_menu_sources(*),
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

  const [venueResp, artistResp, membersResp, memberOrdersResp] = await Promise.all([
    data.source_venue_id
      ? supabase.from("venues").select("*").eq("id", data.source_venue_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.artist_id
      ? supabase.from("artists").select("*").eq("id", data.artist_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.artist_id
      ? supabase
          .from(PARTY_MEMBERS_TABLE)
          .select("id, display_name, role_title, instrument, phone, email, default_pickup_location")
          .eq("artist_id", data.artist_id)
          .eq("is_active", true)
          .order("display_name", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    data.id
      ? supabase.from(PARTY_MEMBER_ORDERS_TABLE).select("party_member_id").eq("event_id", data.id)
      : Promise.resolve({ data: [], error: null }),
  ]);

  return {
    data: {
      ...data,
      venue: venueResp.data || null,
      artist: artistResp.data || null,
      party_members: membersResp.data || [],
      submitted_member_ids: (memberOrdersResp.data || []).map((row) => row.party_member_id),
    },
    error:
      venueResp.error ||
      artistResp.error ||
      membersResp.error ||
      memberOrdersResp.error ||
      null,
  };
}

function SectionLimitNote({ section }) {
  const norm = normalize(section);

  if (isBuildYourOwnSection(section)) {
    return (
      <p className="menu-rule-note">
        Choose burger or chicken sandwich, then add any toppings.
      </p>
    );
  }

  if (isMealSection(section)) {
    return <p className="menu-rule-note">Choose one meal total.</p>;
  }

  if (SINGLE_CHOICE_SECTIONS.has(norm)) {
    return <p className="menu-rule-note">Choose one.</p>;
  }

  return null;
}

function MenuItemButton({ item, selected, onClick }) {
  return (
    <button
      type="button"
      className={`menu-item-row ${selected ? "selected" : ""}`}
      onClick={onClick}
    >
      <span className="menu-checkbox" aria-hidden="true">
        {selected ? "✓" : ""}
      </span>
      <span className="menu-item-title">{itemTitle(item)}</span>
      <span className="menu-item-description">{itemDescription(item)}</span>
    </button>
  );
}

function BuildYourOwnSection({ items, selection, setSelection }) {
  const bases = items.filter(isBuildYourOwnBase);
  const toppings = items.filter(isBuildYourOwnTopping);

  const baseOptions = bases.length
    ? bases
    : [
        { id: "burger", title: "Burger", description: "Build your own burger." },
        { id: "chicken-sandwich", title: "Chicken Sandwich", description: "Build your own chicken sandwich." },
      ];

  const toppingOptions = toppings.length
    ? toppings
    : [
        { id: "cheddar", title: "Cheddar Cheese" },
        { id: "provolone", title: "Provolone" },
        { id: "bacon", title: "Bacon" },
        { id: "mushrooms", title: "Mushrooms" },
        { id: "jalapenos", title: "Jalapenos" },
        { id: "banana-peppers", title: "Banana Peppers" },
      ];

  function selectBase(label) {
    setSelection((current) => {
      const nextBase = current.buildYourOwn?.base === label ? "" : label;

      return {
        ...current,
        bySection: {
          ...(current.bySection || {}),
          __meal__: "",
        },
        buildYourOwn: {
          ...(current.buildYourOwn || {}),
          base: nextBase,
          toppings: nextBase ? current.buildYourOwn?.toppings || {} : {},
        },
      };
    });
  }

  function toggleTopping(label) {
    setSelection((current) => {
      const currentBuild = current.buildYourOwn || { base: "", toppings: {} };
      const toppingsMap = { ...(currentBuild.toppings || {}) };

      if (toppingsMap[label]) {
        delete toppingsMap[label];
      } else {
        toppingsMap[label] = true;
      }

      return {
        ...current,
        buildYourOwn: {
          ...currentBuild,
          toppings: toppingsMap,
        },
      };
    });
  }

  return (
    <div className="menu-section">
      <div className="menu-section-header">
        <h2>Build Your Own</h2>
        <SectionLimitNote section="Build Your Own" />
      </div>

      <div className="byo-subtitle">Pick one base</div>
      <div className="byo-grid">
        {baseOptions.map((option) => {
          const label = itemTitle(option);
          return (
            <button
              key={option.id || label}
              type="button"
              className={`menu-item-row ${selection.buildYourOwn?.base === label ? "selected" : ""}`}
              onClick={() => selectBase(label)}
            >
              <span className="menu-checkbox" aria-hidden="true">
                {selection.buildYourOwn?.base === label ? "✓" : ""}
              </span>
              <span className="menu-item-title">{label}</span>
              <span className="menu-item-description">{itemDescription(option)}</span>
            </button>
          );
        })}
      </div>

      <div className="byo-subtitle">Add toppings</div>
      <div className="byo-grid">
        {toppingOptions.map((option) => {
          const label = itemTitle(option);
          const checked = !!selection.buildYourOwn?.toppings?.[label];
          return (
            <button
              key={option.id || label}
              type="button"
              className={`menu-item-row compact ${checked ? "selected" : ""}`}
              onClick={() => toggleTopping(label)}
              disabled={!selection.buildYourOwn?.base}
            >
              <span className="menu-checkbox" aria-hidden="true">
                {checked ? "✓" : ""}
              </span>
              <span className="menu-item-title">{label}</span>
              <span className="menu-item-description">{itemDescription(option)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MenuSection({ section, items, selection, setSelection }) {
  if (isBuildYourOwnSection(section)) {
    return (
      <BuildYourOwnSection
        items={items}
        selection={selection}
        setSelection={setSelection}
      />
    );
  }

  const norm = normalize(section);
  const isSingle = SINGLE_CHOICE_SECTIONS.has(norm);
  const selectionKey = sectionSelectionKey(section, items[0]);

  function handlePick(item) {
    setSelection((current) => {
      const next = {
        ...current,
        bySection: { ...(current.bySection || {}) },
        buildYourOwn: {
          ...(current.buildYourOwn || {}),
        },
      };

      if (isMealSection(section)) {
        next.bySection.__meal__ =
          next.bySection.__meal__ === item.id ? "" : item.id;
        next.buildYourOwn.base = "";
        next.buildYourOwn.toppings = {};
      } else if (isSingle) {
        next.bySection[selectionKey] =
          next.bySection[selectionKey] === item.id ? "" : item.id;
      } else if (next.bySection[selectionKey] === item.id) {
        delete next.bySection[selectionKey];
      } else {
        next.bySection[selectionKey] = item.id;
      }

      return next;
    });
  }

  return (
    <div className="menu-section">
      <div className="menu-section-header">
        <h2>{section}</h2>
        <SectionLimitNote section={section} />
      </div>

      <div className="menu-items">
        {items.map((item) => (
          <MenuItemButton
            key={item.id}
            item={item}
            selected={selection.bySection?.[selectionKey] === item.id}
            onClick={() => handlePick(item)}
          />
        ))}
      </div>
    </div>
  );
}

function LandingPage({ events, loading, themeStyle }) {
  if (loading) {
    return (
      <main className="app-shell" style={themeStyle}>
        <section className="landing-hero">
          <p className="eyebrow">Black Label VIP</p>
          <h1>Loading upcoming menus...</h1>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell" style={themeStyle}>
      <section className="landing-hero">
        <p className="eyebrow">Black Label VIP</p>
        <h1>Upcoming Menus</h1>
        <p>Choose an event to open the VIP menu.</p>
      </section>

      <section className="event-grid">
        {events.length === 0 ? (
          <div className="empty-card">No public menus are available yet.</div>
        ) : (
          events.map((event) => (
            <a key={event.id} href={`/${event.slug || event.public_token}`} className="event-card">
              <p className="eyebrow">{titleCaseExperience(event.experience_type)}</p>
              <h2>{event.title}</h2>
              <p>{event.band_name || "Black Label VIP"}</p>
              <span>Open Menu</span>
            </a>
          ))
        )}
      </section>
    </main>
  );
}

export default function App() {
  const slug = slugFromPath();

  const [event, setEvent] = useState(null);
  const [artist, setArtist] = useState(null);
  const [venue, setVenue] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [events, setEvents] = useState([]);
  const [partyMembers, setPartyMembers] = useState([]);
  const [submittedMemberIds, setSubmittedMemberIds] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selection, setSelection] = useState({
    bySection: {},
    buildYourOwn: { base: "", toppings: {} },
  });
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const eventMenuSources = useMemo(() => {
    if (!event) return [];

    const sources = [];
    const seen = new Set();

    (event.hospitality_event_menu_sources || [])
      .filter((row) => row?.is_active !== false)
      .sort((a, b) => Number(a?.sort_order ?? 9999) - Number(b?.sort_order ?? 9999))
      .forEach((row) => {
        const sourceId = row?.menu_source_id;
        if (!sourceId || seen.has(sourceId)) return;
        seen.add(sourceId);
        sources.push({
          id: sourceId,
          name:
            row?.hospitality_menu_sources?.name ||
            (event.menu_source_id === sourceId ? event.hospitality_menu_sources?.name : null) ||
            "Menu",
          partner_name:
            row?.hospitality_menu_sources?.partner_name ||
            (event.menu_source_id === sourceId ? event.hospitality_menu_sources?.partner_name : null) ||
            "",
        });
      });

    if (event.menu_source_id && !seen.has(event.menu_source_id)) {
      sources.unshift({
        id: event.menu_source_id,
        name: event.hospitality_menu_sources?.name || "Menu",
        partner_name: event.hospitality_menu_sources?.partner_name || "",
      });
    }

    return sources;
  }, [event]);

  const menuSourcesById = useMemo(() => {
    const map = {};
    eventMenuSources.forEach((source) => {
      map[source.id] = source;
    });
    return map;
  }, [eventMenuSources]);

  const groupedMenus = useMemo(
    () => groupMenuItemsBySource(menuItems, menuSourcesById),
    [menuItems, menuSourcesById]
  );

  const menuItemsById = useMemo(() => {
    const map = {};
    menuItems.forEach((item) => {
      map[item.id] = item;
    });
    return map;
  }, [menuItems]);

  const selectedMember = useMemo(
    () => partyMembers.find((member) => member.id === selectedMemberId) || null,
    [partyMembers, selectedMemberId]
  );

  const selectedPickupLocation = useMemo(
    () => getPickupLocation(selectedMember, event, venue),
    [selectedMember, event, venue]
  );

  const labels = useMemo(
    () => selectionLabels(selection, menuItemsById, menuSourcesById),
    [selection, menuItemsById, menuSourcesById]
  );

  const logoUrl = useMemo(() => getArtistLogo(artist, event), [artist, event]);
  const backgroundUrl = useMemo(
    () => getArtistBackground(artist, event),
    [artist, event]
  );
  const accentColor = useMemo(
    () => normalizeHexColor(event?.accent_color),
    [event?.accent_color]
  );
  const accentDark = useMemo(() => darkenHex(accentColor, 0.24), [accentColor]);
  const themeStyle = useMemo(
    () => ({
      "--hot": accentColor,
      "--red": accentDark,
      "--line-hot": rgbaFromHex(accentColor, 0.58),
      "--accent-soft": rgbaFromHex(accentColor, 0.15),
      "--accent-soft-subtle": rgbaFromHex(accentColor, 0.08),
      "--accent-shadow": rgbaFromHex(accentDark, 0.85),
    }),
    [accentColor, accentDark]
  );

  useEffect(() => {
    if (!slug) {
      document.title = "Black Label VIP Menu";
      const descriptionTag = document.querySelector('meta[name="description"]');
      if (descriptionTag) {
        descriptionTag.setAttribute("content", "Black Label VIP hospitality menus and order requests.");
      }
      return;
    }

    if (event?.title) {
      const bandLabel = event?.band_name || artist?.name || "Black Label VIP";
      document.title = `${event.title} | ${bandLabel}`;

      const descriptionTag = document.querySelector('meta[name="description"]');
      if (descriptionTag) {
        descriptionTag.setAttribute(
          "content",
          `Order hospitality for ${event.title}${venue?.name ? ` at ${venue.name}` : ""}.`
        );
      }
      return;
    }

    document.title = "Black Label VIP Menu";
  }, [slug, event, artist, venue]);

  useEffect(() => {
    async function loadLanding() {
      if (slug) return;

      setLoading(true);

      const { data, error } = await supabase
        .from("hospitality_events")
        .select("*")
        .eq("is_active", true)
        .eq("is_public", true)
        .gte("event_date", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10))
        .order("is_featured", { ascending: false })
        .order("event_date", { ascending: true });

      if (error) {
        setMessage(error.message || "Unable to load menus.");
      }

      setEvents(data || []);
      setLoading(false);
    }

    loadLanding();
  }, [slug]);

  useEffect(() => {
    async function loadEvent() {
      if (!slug) return;

      setLoading(true);
      setMessage("");

      const { data, error: fetchError } = await fetchEvent(slug);

      if (fetchError) {
        setMessage(fetchError.message || "Unable to load this menu.");
        setLoading(false);
        return;
      }

      if (!data) {
        setMessage("This menu link is not active or does not exist.");
        setLoading(false);
        return;
      }

      setEvent(data);
      setArtist(data.artist || null);
      setVenue(data.venue || null);
      setPartyMembers(data.party_members || []);
      setSubmittedMemberIds(data.submitted_member_ids || []);

      const ids = (data.hospitality_event_menu_items || [])
        .filter((row) => row?.is_available !== false)
        .map((row) => row.menu_item_id || row.hospitality_menu_items?.id)
        .filter(Boolean);

      if (ids.length === 0) {
        setMenuItems([]);
        setLoading(false);
        return;
      }

      const { data: itemRows, error: itemError } = await supabase
        .from("hospitality_menu_items")
        .select("*")
        .in("id", ids);

      if (itemError) {
        setMessage(itemError.message || "Unable to load menu items.");
        setLoading(false);
        return;
      }

      setMenuItems((itemRows || []).filter((item) => item.is_active !== false));
      setLoading(false);
    }

    loadEvent();
  }, [slug]);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!event) return;

    if (!selectedMember) {
      setMessage("Select who this order is for.");
      return;
    }

    if (submittedMemberIds.includes(selectedMember.id)) {
      setMessage("That hospitality guest already has an order for this event.");
      return;
    }

    const itemsJson = buildItemsJson(selection, menuItemsById, menuSourcesById);

    if (itemsJson.length === 0) {
      setMessage("Choose your items before submitting.");
      return;
    }

    const mealSelected = Boolean(selection.bySection?.__meal__ || selection.buildYourOwn?.base);

    if (!mealSelected) {
      setMessage("Choose one meal before submitting.");
      return;
    }

    setSubmitting(true);
    setMessage("Submitting order...");

    const { data: lockRow, error: lockError } = await supabase
      .from(PARTY_MEMBER_ORDERS_TABLE)
      .insert({
        event_id: event.id,
        party_member_id: selectedMember.id,
      })
      .select("id")
      .single();

    if (lockError) {
      setSubmitting(false);

      if (isDuplicateSubmissionError(lockError)) {
        setSubmittedMemberIds((current) =>
          current.includes(selectedMember.id) ? current : [...current, selectedMember.id]
        );
        setMessage("That hospitality guest already has an order for this event.");
        return;
      }

      setMessage(lockError.message || "Unable to reserve this guest for ordering.");
      return;
    }

    const payload = {
      event_slug: event.slug,
      event_title: event.title,
      venue_label: venue?.name || null,
      public_link_token: event.public_token || event.slug,
      customer_name: selectedMember.display_name,
      customer_phone: selectedMember.phone?.trim() || "No phone provided",
      seat_or_pickup_location: selectedPickupLocation || null,
      notes: notes.trim() || null,
      items_json: itemsJson,
      selection_count: itemsJson.length,
      request_payload: {
        event_id: event.id,
        artist_id: event.artist_id,
        source_venue_id: event.source_venue_id,
        menu_source_id: event.menu_source_id,
        menu_source_ids: eventMenuSources.map((source) => source.id),
        menu_sources: eventMenuSources,
        selected_labels: labels,
        selection,
        party_member_id: selectedMember.id,
        party_member_name: selectedMember.display_name,
        party_member_role_title: selectedMember.role_title || null,
        party_member_instrument: selectedMember.instrument || null,
        pickup_location: selectedPickupLocation || null,
      },
      submission_source: "blacklabelvip-menu",
      status: "submitted",
      pdf_status: "pending",
    };

    const { error: orderError } = await supabase
      .from(ORDER_TABLE)
      .insert(payload);

    if (orderError) {
      await supabase.from(PARTY_MEMBER_ORDERS_TABLE).delete().eq("id", lockRow.id);
      setSubmitting(false);
      setMessage(orderError.message || "Order failed.");
      return;
    }

    setSubmitting(false);
    setSubmittedMemberIds((current) =>
      current.includes(selectedMember.id) ? current : [...current, selectedMember.id]
    );
    setSelectedMemberId("");
    setSelection({ bySection: {}, buildYourOwn: { base: "", toppings: {} } });
    setNotes("");
    setMessage("Order submitted. Black Label VIP has received it.");
  }

  if (!slug) {
    return <LandingPage events={events} loading={loading} themeStyle={themeStyle} />;
  }

  if (loading) {
    return (
      <main className="app-shell" style={themeStyle}>
        <section className="landing-hero">
          <p className="eyebrow">Black Label VIP</p>
          <h1>Loading Menu...</h1>
        </section>
      </main>
    );
  }

  if (message && !event) {
    return (
      <main className="app-shell" style={themeStyle}>
        <section className="landing-hero">
          <p className="eyebrow">Black Label VIP</p>
          <h1>Menu unavailable</h1>
          <p>{message}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell" style={themeStyle}>
      <section
        className="event-hero"
        style={{
          backgroundImage: backgroundUrl
            ? `linear-gradient(90deg, rgba(0,0,0,.86), rgba(0,0,0,.55)), url(${backgroundUrl})`
            : "linear-gradient(90deg, rgba(0,0,0,.9), rgba(0,0,0,.55))",
        }}
      >
        <div className="event-hero-inner">
          <img src={logoUrl} alt={event?.band_name || event?.title} className="event-logo" />
          <p className="eyebrow">{titleCaseExperience(event?.experience_type)}</p>
          <h1>{event?.title}</h1>
          <p className="event-meta">
            {[event?.band_name, venue?.name, venue?.city, venue?.state].filter(Boolean).join(" • ")}
          </p>
          <a href="#order" className="primary-action">Build Your Order</a>
        </div>
      </section>

      <section id="order" className="order-layout">
        <div className="order-header">
          <p className="eyebrow">{venue?.name || "Black Label VIP"}</p>
          <h2>Check what you want.</h2>
          <p>Choose your items and submit your order directly to Black Label VIP.</p>
        </div>

        {menuItems.length === 0 ? (
          <div className="empty-card">
            <h2>No menu items attached yet.</h2>
            <p>This event is active, but the Hub has not attached any menu items to it.</p>
          </div>
        ) : (
          <div className="menu-and-summary">
            <div className="menu-grid">
              {groupedMenus.map((menuGroup) => (
                <div key={menuGroup.sourceId}>
                  {groupedMenus.length > 1 ? (
                    <div className="menu-section">
                      <div className="menu-section-header">
                        <h2>{menuGroup.sourceName}</h2>
                        {menuGroup.sourcePartnerName ? (
                          <p className="menu-rule-note">{menuGroup.sourcePartnerName}</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {Object.entries(menuGroup.sections).map(([section, items]) => (
                    <MenuSection
                      key={`${menuGroup.sourceId}-${section}`}
                      section={section}
                      items={items}
                      selection={selection}
                      setSelection={setSelection}
                    />
                  ))}
                </div>
              ))}
            </div>

            <form className="order-summary" onSubmit={handleSubmit}>
              <p className="eyebrow">Selected</p>
              <h2>{selectedCount(selection)} Items</h2>
              <div className="selected-list">
                {labels.length === 0 ? (
                  <p>No items selected yet.</p>
                ) : (
                  labels.map((label) => <span key={label}>{label}</span>)
                )}
              </div>

              <label>
                Who Is This Order For?
                <select
                  value={selectedMemberId}
                  onChange={(event_) => {
                    setSelectedMemberId(event_.target.value);
                    setMessage("");
                  }}
                >
                  <option value="">Select your name</option>
                  {partyMembers.map((member) => {
                    const alreadySubmitted = submittedMemberIds.includes(member.id);
                    return (
                      <option key={member.id} value={member.id} disabled={alreadySubmitted}>
                        {alreadySubmitted
                          ? `${partyMemberLabel(member)} - already ordered`
                          : partyMemberLabel(member)}
                      </option>
                    );
                  })}
                </select>
              </label>

              {selectedMember ? (
                <div className="member-summary">
                  <div className="member-summary-row">
                    <span className="member-summary-label">Guest</span>
                    <strong>{selectedMember.display_name}</strong>
                  </div>
                  {selectedMember.instrument || selectedMember.role_title ? (
                    <div className="member-summary-row">
                      <span className="member-summary-label">Role</span>
                      <span>{[selectedMember.instrument, selectedMember.role_title].filter(Boolean).join(" • ")}</span>
                    </div>
                  ) : null}
                  {selectedPickupLocation ? (
                    <div className="member-summary-row">
                      <span className="member-summary-label">Pickup</span>
                      <span>{selectedPickupLocation}</span>
                    </div>
                  ) : null}
                  {selectedMember.phone ? (
                    <div className="member-summary-row">
                      <span className="member-summary-label">Phone</span>
                      <span>{selectedMember.phone}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {partyMembers.length === 0 ? (
                <p className="helper-text">
                  No hospitality guests are attached to this artist yet.
                </p>
              ) : null}

              <label>
                Notes
                <textarea
                  value={notes}
                  onChange={(event_) => setNotes(event_.target.value)}
                  placeholder="Allergies, sauces, special instructions..."
                />
              </label>

              <button type="submit" disabled={submitting || !selectedMember || partyMembers.length === 0}>
                {submitting ? "Submitting..." : "Submit Order"}
              </button>

              {message ? <p className="form-message">{message}</p> : null}
            </form>
          </div>
        )}
      </section>
    </main>
  );
}
