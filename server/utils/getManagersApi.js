const {DATA} = require("../instance");

async function getManagers(managerIds) {
  if (!managerIds || managerIds.length === 0) {
    return [];
  }
  
  try {
    const headers = new Headers();
    headers.append("Cookie", DATA.COOKIE);
    const response = await fetch(DATA.URL + '/EngagementAnalyser/GetUserDetailsById', {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        user_ids: managerIds,
        pbqBeYWPUn: DATA.CSRF
      })
    });

    const rawData = await response.json();
    
    // Convert the manager data into a list format
    const managerList = Object.values(rawData).map(manager => ({
      id: manager.user_id,
      name: manager.name,
      email: manager.email,
      designation:manager.designation_wo_code,
      department : manager.department_wo_code,
    }));
    
    if (managerList.length === 0) {
      console.warn(`No manager data found for IDs: ${managerIds.join(', ')}`);
    }
    
    return managerList;
  } catch (error) {
    console.error("Error fetching manager details:", error);
    return [];
  }
}

module.exports = { getManagers };