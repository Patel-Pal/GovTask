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

  // Helper: normalize string for comparison
  const normalize = (text) =>
    text?.toString().toLowerCase().replace(/\s+/g, "").trim();

  // Load CSV once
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

  // After CSV load, try location detection
  useEffect(() => {
    if (csvData.length === 0) return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        handlePositionSuccess,
        () => setShowPopup(true),
        { timeout: 10000 }
      );
    } else {
      setShowPopup(true);
    }
  }, [csvData]);

  // Success: match state & district properly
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

      console.log("Detected:", { stateName, districtName });

      if (!stateName || !districtName) {
        setShowPopup(true);
        return;
      }

      // Find exact match for state
      const foundState = csvData.find(
        (d) => normalize(d.state_name) === stateName
      );

      // Find exact match for district within the same state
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

        // Auto-fetch for detected area
        fetchData(
          "2023-2024",
          "Jan",
          foundState.state_code,
          foundDistrict.district_code
        );
      } else {
        // If not perfect match, allow manual selection
        console.log("Could not match location to CSV");
        setShowPopup(true);
      }
    } catch (error) {
      console.error("Location error:", error);
      setShowPopup(true);
    }
  };

  // When state is selected manually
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

  // Fetch data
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
    <div className="p-6 bg-gray-100 min-h-screen">
      {/* Location popup */}
      {showPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white text-gray-800 p-6 rounded-xl shadow-lg w-80 text-center">
            <h3 className="text-lg font-semibold mb-2">
              📍 Location Access Required
            </h3>
            <p className="text-sm mb-4">
              Please enable location services or select manually.
            </p>
            <button
              onClick={() => setShowPopup(false)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Okay
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto bg-white shadow-lg rounded-xl p-6">
        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
          MGNREGA District Performance Viewer
        </h2>

        {detectedLocation && (
          <p className="text-center text-green-700 mb-4">
            ✅ Showing data for {detectedLocation.district},{" "}
            {detectedLocation.state}
          </p>
        )}

        {/* Dropdown filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          {/* Year */}
          <select
            className="p-2 border rounded-lg w-full"
            value={selected.year}
            onChange={(e) =>
              setSelected({ ...selected, year: e.target.value })
            }
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {/* Month */}
          <select
            className="p-2 border rounded-lg w-full"
            value={selected.month}
            onChange={(e) =>
              setSelected({ ...selected, month: e.target.value })
            }
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {/* State */}
          <select
            className="p-2 border rounded-lg w-full"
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
            className="p-2 border rounded-lg w-full"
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

        <button
          onClick={() => fetchData()}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 w-full md:w-auto"
          disabled={loading}
        >
          {loading ? "Fetching Data..." : "View Performance"}
        </button>

        {/* Data Display */}
        <div className="mt-6">
          {loading && <p className="text-center text-gray-600">Loading...</p>}
          {apiData && apiData.length > 0 && (
            <div className="overflow-x-auto mt-4">
              <table className="min-w-full border text-sm">
                <thead className="bg-gray-200">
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
                    <tr key={i} className="odd:bg-gray-50">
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
          )}

          {apiData && apiData.length === 0 && !loading && (
            <p className="text-center text-gray-500 mt-4">
              No records found for selected filters.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default MGNREGADataViewer;
