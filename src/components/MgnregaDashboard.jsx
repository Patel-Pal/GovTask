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
  const [apiData, setApiData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  const years = ["2024-2025", "2023-2024", "2022-2023", "2021-2022"];
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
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

  // Detect user location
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

  const handlePositionSuccess = async (pos) => {
    const { latitude, longitude } = pos.coords;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
      );
      const data = await res.json();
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
      } else setShowPopup(true);
    } catch (err) {
      console.error(err);
      setShowPopup(true);
    }
  };

  useEffect(() => {
    if (selected.state) {
      const filtered = csvData.filter((d) => d.state_code === selected.state);
      setDistricts(filtered);
    } else setDistricts([]);
  }, [selected.state, csvData]);

  // ✅ API Fetch Function
  const fetchData = async (
    year = selected.year,
    month = selected.month,
    state = selected.state,
    district = selected.district
  ) => {
    if (!year || !state)
      return alert("Please select Year and State!");

    setLoading(true);
    setApiData([]);
    setCurrentPage(1);

    try {
      let url = `https://api.data.gov.in/resource/ee03643a-ee4c-48c2-ac30-9f2ff26ab722`;
      const apiKey = `579b464db66ec23bdd0000013c3534436fd642404fa1d84db4da1d56`;
      url += `?api-key=${apiKey}&format=json&limit=100&filters[fin_year]=${year}`;

      // Build filters
      if (month !== "All Months") url += `&filters[month]=${month}`;
      url += `&filters[state_code]=${state}`;
      if (district) url += `&filters[district_code]=${district}`;

      const res = await fetch(url);
      const data = await res.json();
      if (data.records?.length > 0) setApiData(data.records);
    } catch (error) {
      console.error("API Error:", error);
    } finally {
      setLoading(false);
    }
  };

  // Pagination
  const totalPages = Math.ceil(apiData.length / rowsPerPage);
  const currentData = apiData.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  return (
    <div className="min-h-screen bg-[#f5f7fa] font-sans">
      {/* Header */}
      <header className="bg-linear-to-r from-[#0C3B70] via-[#144f99] to-[#0C3B70] text-white py-5 shadow-lg">
        <div className="container mx-auto text-center">
          <h1 className="text-3xl font-bold">MGNREGA District Performance Portal</h1>
          <p className="text-sm text-blue-100 mt-1">
            Ministry of Rural Development, Government of India
          </p>
        </div>
      </header>

      {/* Loader */}
      {loading && (
        <div className="fixed inset-0 bg-white bg-opacity-40 flex flex-col items-center justify-center z-50 backdrop-blur-sm">
          <div className="w-16 h-16 border-4 border-white border-t-[#FFD700] rounded-full animate-spin"></div>
          <p className="text-black mt-4 text-lg font-medium tracking-wide">
            Fetching Data, Please Wait...
          </p>
        </div>
      )}

      {/* Popup */}
      {showPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg text-center shadow-lg w-80">
            <h3 className="font-semibold mb-2 text-lg text-[#0C3B70]">
              📍 Location Access Required
            </h3>
            <p className="text-sm mb-4 text-gray-600">
              Please allow location access or select manually.
            </p>
            <button
              className="bg-[#0C3B70] text-white px-4 py-2 rounded hover:bg-[#144f99]"
              onClick={() => setShowPopup(false)}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Main */}
      <main className="container mx-auto py-8 px-4">
        {detectedLocation && (
          <div className="bg-green-100 border border-green-400 text-green-800 text-center py-2 rounded-lg mb-6 font-medium">
            ✅ Showing data for {detectedLocation.district}, {detectedLocation.state}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white shadow-lg rounded-xl p-6 border border-gray-200 mb-8">
          <h2 className="text-xl font-semibold text-[#0C3B70] mb-4 border-b pb-2">
            Filter MGNREGA Data
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Year */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.year}
              onChange={(e) =>
                setSelected({ ...selected, year: e.target.value })
              }
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            {/* Month */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.month}
              onChange={(e) =>
                setSelected({ ...selected, month: e.target.value })
              }
            >
              <option value="All Months">All Months</option>
              {months.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            {/* State */}
            <select
              className="p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              value={selected.state}
              onChange={(e) =>
                setSelected({
                  ...selected,
                  state: e.target.value,
                  district: "",
                })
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
              <option value="">All District's</option>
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
              View Performance
            </button>
          </div>
        </div>

        {/* Table */}
        {!loading && apiData.length > 0 && (
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
            <h2 className="text-xl font-semibold mb-4 text-[#0C3B70] border-b pb-2">
              District Performance Data
            </h2>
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
                  {currentData.map((row, i) => (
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

            {/* Pagination */}
            <div className="flex justify-between items-center mt-4 text-sm">
              <p>
                Page {currentPage} of {totalPages}
              </p>
              <div>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border rounded mr-2 disabled:opacity-50"
                >
                  Prev
                </button>
                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 border rounded disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#0C3B70] text-white text-center py-3 mt-8 shadow-inner">
        <p className="text-sm">
          © {new Date().getFullYear()} Ministry of Rural Development | Data Source: data.gov.in
        </p>
      </footer>
    </div>
  );
};

export default MGNREGADataViewer;
