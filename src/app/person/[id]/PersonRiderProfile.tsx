import { getServiceClient } from "@/lib/supabase/server";

// Rider profiles are precomputed by the admin tool (coggs-admin,
// lib/rider-profiles.js) into the rider_profile table: one row per rider.
// This component only reads that row, so a profile view costs one small
// query instead of crunching every result in the database.

type RiderBarValue = {
  category_id: string;
  category_name: string;
  display_order: number;
  value: number;
};

type RiderSliderValue = {
  category_id: string;
  category_name: string;
  display_order: number;
  low_label: string;
  high_label: string;
  position: number;
};

type RiderProfileRow = {
  data_points: number;
  new_rider_mode: boolean;
  bars: RiderBarValue[];
  sliders: RiderSliderValue[];
};

async function fetchRiderProfile(
  personId: string,
): Promise<RiderProfileRow | null> {
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("rider_profile")
    .select("data_points, new_rider_mode, bars, sliders")
    .eq("person_id", personId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as RiderProfileRow | null) ?? null;
}

function ProgressBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="h-3 w-full rounded overflow-hidden bg-surface-border-strong">
      <div
        className="h-full transition-all"
        style={{
          width: `${pct}%`,
          backgroundColor: "var(--color-accent-1)",
        }}
      />
    </div>
  );
}

function PreferenceSlider({
  position,
  lowLabel,
  highLabel,
}: {
  position: number;
  lowLabel: string;
  highLabel: string;
}) {
  const clampedPos = Math.max(0, Math.min(1, position));
  const width = 200;
  const height = 110;
  const cx = width / 2;
  const cy = height - 10;
  const r = 80;
  const stroke = 16;
  const arcPath = `
    M ${cx - r} ${cy}
    A ${r} ${r} 0 0 1 ${cx + r} ${cy}
  `;
  const angleDeg = 180 - clampedPos * 180;
  const angleRad = (angleDeg * Math.PI) / 180;
  const markerX = cx + r * Math.cos(angleRad);
  const markerY = cy - r * Math.sin(angleRad);

  return (
    <div className="flex flex-col items-center w-[200px]">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
      >
        <defs>
          <linearGradient
            id="preferenceGradient"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="var(--color-accent-1)" />
            <stop offset="100%" stopColor="var(--color-accent-2)" />
          </linearGradient>
        </defs>
        <path
          d={arcPath}
          stroke="url(#preferenceGradient)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
        />
        <circle
          cx={markerX}
          cy={markerY}
          r={11}
          fill="var(--color-marker-fill)"
          stroke="var(--color-marker-stroke)"
          strokeWidth={2.5}
        />
        <circle
          cx={markerX}
          cy={markerY}
          r={5}
          fill="var(--color-marker-stroke)"
        />
      </svg>
      <div className="flex justify-between w-full text-xs -mt-1 text-surface-foreground">
        <span>{lowLabel}</span>
        <span>{highLabel}</span>
      </div>
    </div>
  );
}

function BarRow({ entry }: { entry: RiderBarValue }) {
  return (
    <div className="grid grid-cols-[100px_1fr] items-center gap-3 mb-2">
      <div className="text-sm truncate text-surface-foreground">
        {entry.category_name}
      </div>
      <ProgressBar value={entry.value} />
    </div>
  );
}

function SliderRow({ entry }: { entry: RiderSliderValue }) {
  return (
    <div className="flex justify-center my-2">
      <PreferenceSlider
        position={entry.position}
        lowLabel={entry.low_label}
        highLabel={entry.high_label}
      />
    </div>
  );
}

function ProfileCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="surface-dark rounded-lg p-4 mb-8 border bg-surface border-surface-border max-w-md mx-auto">
      <h3 className="text-sm font-semibold uppercase tracking-wide mb-3 text-surface-muted">
        {title}
      </h3>
      {children}
    </div>
  );
}

function NewRiderBanner({ dataPoints }: { dataPoints: number }) {
  const message =
    dataPoints === 0
      ? "Race events to see your terrain affinity."
      : `Showing a preliminary profile based on limited data point${dataPoints === 1 ? "" : "s"}. Race more events for accurate stats.`;

  return (
    <div
      className="rounded-lg p-3 mb-8 max-w-md mx-auto text-center text-sm border"
      style={{
        backgroundColor: "var(--color-accent-1)",
        color: "white",
        borderColor: "var(--color-accent-1-hover)",
      }}
    >
      <span className="font-semibold">Welcome!</span> {message}
    </div>
  );
}

export async function PersonRiderProfile({
  personId,
}: {
  personId: string;
}) {
  let profile: RiderProfileRow | null = null;
  let errorMsg: string | null = null;

  try {
    profile = await fetchRiderProfile(personId);
  } catch (e) {
    errorMsg = e instanceof Error ? e.message : String(e);
  }

  if (errorMsg) {
    return (
      <section className="mb-8">
        <h2 className="text-lg font-medium mb-3 text-page-foreground">
          Rider profile
        </h2>
        <p className="text-sm text-danger">Error: {errorMsg}</p>
      </section>
    );
  }

  // No row means no tagged rides yet: show the new rider welcome.
  const dataPoints = profile?.data_points ?? 0;
  const newRiderMode = profile?.new_rider_mode ?? true;
  const bars = profile?.bars ?? [];
  const sliders = newRiderMode ? [] : (profile?.sliders ?? []);

  // If they're a new rider, always show the banner — even with no bars
  if (!newRiderMode && bars.length === 0 && sliders.length === 0) return null;

  return (
    <section>
      {newRiderMode && <NewRiderBanner dataPoints={dataPoints} />}

      {bars.length > 0 && (
        <ProfileCard title="Terrain Affinity">
          {bars.map((entry) => (
            <BarRow key={entry.category_id} entry={entry} />
          ))}
        </ProfileCard>
      )}

      {sliders.length > 0 && (
        <ProfileCard title="Rider Type">
          {sliders.map((entry) => (
            <SliderRow key={entry.category_id} entry={entry} />
          ))}
        </ProfileCard>
      )}
    </section>
  );
}
