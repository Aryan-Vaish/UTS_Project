// 1. The Mumbai Suburban Graph (Major Stations)
export const railwayGraph: Record<string, string[]> = {
  // --- Western Line (WR) ---
  'Churchgate': ['Marine Lines'],
  'Marine Lines': ['Churchgate', 'Charni Road'],
  'Charni Road': ['Marine Lines', 'Grant Road'],
  'Grant Road': ['Charni Road', 'Mumbai Central'],
  'Mumbai Central': ['Grant Road', 'Dadar'], // Skipping minor stations for brevity
  'Dadar': ['Mumbai Central', 'Bandra', 'Byculla', 'Kurla'], // MAJOR INTERCHANGE
  'Bandra': ['Dadar', 'Andheri', 'Vadala Road'], // WR/HR Interchange
  'Andheri': ['Bandra', 'Borivali'],
  'Borivali': ['Andheri', 'Bhayandar'],
  'Bhayandar': ['Borivali', 'Virar'],
  'Virar': ['Bhayandar'],

  // --- Central Line (CR) ---
  'CSMT': ['Byculla', 'Vadala Road'], // CR/HR Start
  'Byculla': ['CSMT', 'Dadar'],
  'Kurla': ['Dadar', 'Ghatkopar', 'Vadala Road', 'Chembur'], // MAJOR INTERCHANGE
  'Ghatkopar': ['Kurla', 'Thane'],
  'Thane': ['Ghatkopar', 'Dombivli'],
  'Dombivli': ['Thane', 'Kalyan'],
  'Kalyan': ['Dombivli'],

  // --- Harbour Line (HR) ---
  'Vadala Road': ['CSMT', 'Bandra', 'Kurla'],
  'Chembur': ['Kurla', 'Vashi'],
  'Vashi': ['Chembur', 'Nerul'],
  'Nerul': ['Vashi', 'Panvel'],
  'Panvel': ['Nerul']
};

export const getAllStations = () => Object.keys(railwayGraph).sort();

// 2. Breadth-First Search (BFS) to find the shortest path
export const findShortestPath = (start: string, target: string): string[] | null => {
  if (start === target) return [start];
  if (!railwayGraph[start] || !railwayGraph[target]) return null;

  const queue: string[][] = [[start]];
  const visited = new Set<string>([start]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const node = path[path.length - 1];

    for (const neighbor of railwayGraph[node]) {
      if (!visited.has(neighbor)) {
        const newPath = [...path, neighbor];
        if (neighbor === target) return newPath;
        visited.add(neighbor);
        queue.push(newPath);
      }
    }
  }
  return null;
};

// 3. Dynamic Fare Calculator based on 'hops' (distance)
export const calculateFare = (path: string[] | null): number => {
  if (!path || path.length < 2) return 0;
  const hops = path.length - 1;
  const baseFare = 5;
  const farePerHop = 2; // Rs 2 per major station hop
  return baseFare + (hops * farePerHop);
};

// 4. Dynamic Fare Multipliers for fintech-style pricing
export const calculateDynamicFare = (
  baseFare: number,
  ticketClass: string,
  ticketType: string,
  passType: string
): number => {
  const classMultiplier =
    ticketClass === "First" ? 5 : ticketClass === "AC" ? 6 : 1; // Second default
  const typeMultiplier = ticketType === "Return" ? 2 : 1; // Single default
  const passMultiplier =
    passType === "Monthly" ? 15 : passType === "Quarterly" ? 40 : 1; // None default

  const raw = baseFare * classMultiplier * typeMultiplier * passMultiplier;
  // Round to nearest multiple of 5 (e.g., 12 -> 15, 21 -> 25).
  const roundedToFive = Math.round(raw / 5) * 5;
  return Number.isFinite(roundedToFive) ? roundedToFive : 0;
};