import React, { useEffect, useState } from "react";
import Papa from "papaparse";

const MGNREGADataViewer = () => {
  const [csvData, setCsvData] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selected, setSelected] = useState({
    year: "2023-2024",
    month: "Jan",
    state: "",
    district: "",
  });
  const [apiData, setApiData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState(null);

  const years = ["2024-2025", "2023-2024", "2022-2023", "2021-2022"];
  const months = [
    "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"
  ];

  const normalize = (text) =>
    text?.toString().toLowerCase().replace(/\s+/g, "").trim();

  // Load CSV
  useEffect(() => {
    fetch("/state_district_data.csv")
      .then((res) => res.text())
      .then((text) => {
        Papa.parse(text, {
          header: true,
          complete: (results) => {
            const data = results.data.filter(
              (d) => d.state_code && d.district_code
            );
            setCsvData(data);
            const uniqueStates = [
              ...new Map(data.map((d) => [d.state_code, d])).values(),
            ];
            setStates(uniqueStates);
          },
        });
      });
  }, []);

  // Detect user location after CSV loaded
  useEffect(() => {
    if (csvData.length === 0) return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        handlePositionSuccess,
        () => setShowPopup(true),
        { timeout: 10000 }
      );
    } else setShowPopup(true);
  }, [csvData]);

  // Handle successful location detection
  const handlePositionSuccess = async (pos) => {
    const { latitude, longitude } = pos.coords;

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
      );
      const data = await response.json();
      const address = data.address;
      const stateName = normalize(address.state || "");
      const districtName = normalize(address.state_district || "");

      const foundState = csvData.find(
        (d) => normalize(d.state_name) === stateName
      );

      const foundDistrict = csvData.find(
        (d) =>
          normalize(d.state_name) === stateName &&
          normalize(d.district_name) === districtName
      );

      if (foundState && foundDistrict) {
        setSelected((prev) => ({
          ...prev,
          state: foundState.state_code,
          district: foundDistrict.district_code,
        }));
        setDetectedLocation({
          state: foundState.state_name,
          district: foundDistrict.district_name,
        });
        fetchData(
          "2023-2024",
          "Jan",
          foundState.state_code,
          foundDistrict.district_code
        );
      } else {
        setShowPopup(true);
      }
    } catch (error) {
      console.error("Location error:", error);
      setShowPopup(true);
    }
  };

  // Filter districts based on state
  useEffect(() => {
    if (selected.state) {
      const filtered = csvData.filter(
        (d) => d.state_code === selected.state
      );
      setDistricts(filtered);
    } else {
      setDistricts([]);
    }
  }, [selected.state, csvData]);

  // Fetch API data
  const fetchData = async (
    year = selected.year,
    month = selected.month,
    state = selected.state,
    district = selected.district
  ) => {
    if (!year || !month || !state || !district)
      return alert("Please select all fields!");

    setLoading(true);
    setApiData(null);

    try {
      const url = `https://api.data.gov.in/resource/ee03643a-ee4c-48c2-ac30-9f2ff26ab722?api-key=579b464db66ec23bdd0000013c3534436fd642404fa1d84db4da1d56&format=json&limit=100&filters[fin_year]=${year}&filters[month]=${month}&filters[state_code]=${state}&filters[district_code]=${district}`;
      const res = await fetch(url);
      const data = await res.json();
      setApiData(data.records || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-gradient-to-r from-[#0C3B70] via-[#144f99] to-[#0C3B70] text-white py-5 shadow-md">
        <div className="container mx-auto text-center">
          <h1 className="text-3xl font-bold tracking-wide">
            MGNREGA District Performance Portal
          </h1>
          <p className="text-sm mt-1 text-blue-100">
            Ministry of Rural Development, Government of India
          </p>
        </div>
      </header>

      {/* Popup for denied location */}
      {showPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white text-gray-800 p-6 rounded-xl shadow-lg w-80 text-center">
            <h3 className="text-lg font-semibold mb-2">📍 Location Access Required</h3>
            <p className="text-sm mb-4">
              Please enable location services or select manually.
            </p>
            <button
              onClick={() => setShowPopup(false)}
              className="bg-blue-700 text-white px-4 py-2 rounded-lg hover:bg-blue-800"
            >
              Okay
            </button>
          </div>
        </div>
      )}

      <main className="container mx-auto py-8 px-4">
        {/* Location Info */}
        {detectedLocation && (
          <div className="bg-green-100 border border-green-300 text-green-800 text-center py-2 rounded-lg mb-6 font-medium">
            ✅ Displaying data for {detectedLocation.district}, {detectedLocation.state}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200 mb-8">
          <h2 className="text-xl font-semibold mb-4 text-[#0C3B70] border-b pb-2">
            Filter MGNREGA Data
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Year */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.year}
              onChange={(e) => setSelected({ ...selected, year: e.target.value })}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {/* Month */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.month}
              onChange={(e) => setSelected({ ...selected, month: e.target.value })}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {/* State */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.state}
              onChange={(e) =>
                setSelected({ ...selected, state: e.target.value, district: "" })
              }
            >
              <option value="">Select State</option>
              {states.map((s, i) => (
                <option key={i} value={s.state_code}>
                  {s.state_name}
                </option>
              ))}
            </select>

            {/* District */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.district}
              onChange={(e) =>
                setSelected({ ...selected, district: e.target.value })
              }
            >
              <option value="">Select District</option>
              {districts.map((d, i) => (
                <option key={i} value={d.district_code}>
                  {d.district_name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 text-center">
            <button
              onClick={() => fetchData()}
              className="bg-[#0C3B70] text-white px-8 py-2 rounded-lg hover:bg-[#144f99] transition"
              disabled={loading}
            >
              {loading ? "Fetching Data..." : "View Performance"}
            </button>
          </div>
        </div>

        {/* Data Table */}
        {apiData && (
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
            <h2 className="text-xl font-semibold mb-4 text-[#0C3B70] border-b pb-2">
              District Performance Data
            </h2>
            {loading && <p className="text-center text-gray-600">Loading...</p>}
            {apiData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full border text-sm">
                  <thead className="bg-[#0C3B70] text-white">
                    <tr>
                      {Object.keys(apiData[0]).map((key) => (
                        <th key={key} className="p-2 border text-left">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {apiData.map((row, i) => (
                      <tr
                        key={i}
                        className="odd:bg-gray-50 even:bg-white hover:bg-blue-50"
                      >
                        {Object.values(row).map((val, j) => (
                          <td key={j} className="p-2 border">
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              !loading && (
                <p className="text-center text-gray-500 mt-4">
                  No records found for selected filters.
                </p>
              )
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#0C3B70] text-white text-center py-3 mt-8">
        <p className="text-sm">
          © {new Date().getFullYear()} Ministry of Rural Development | Data Source: data.gov.in
        </p>
      </footer>
    </div>
  );
};

export default MGNREGADataViewer;
