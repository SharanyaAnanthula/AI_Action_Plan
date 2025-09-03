const {getManagers} = require("./getManagersApi");

async function getManagerDetailsMap(allResponses) {
  // 1. Extract unique manager user_ids
  const managerIds = new Set();
  allResponses.forEach((response) => {
    const id = response.user_details?.manager_id;
    if (id) managerIds.add(id);
  });

  const managerIdList = Array.from(managerIds);
  if (managerIdList.length === 0) return {};

  // 2. Call external API to fetch manager details
  try {
    const headers = new Headers();
    headers.append("Cookie", DATA.COOKIE);
    const response = await fetch(DATA.URL + '/EngagementAnalyser/GetUserDetailsById', {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        user_ids: managerIdList,
        pbqBeYWPUn: DATA.CSRF
      })
    });

    const rawData = await response.json();

    // 3. Build manager map from API response
    const managerMap = {};
    Object.values(rawData).forEach((manager) => {
  // Store the complete manager object by user_id
  managerMap[manager.user_id] = {
    id: manager.user_id,
    name: manager.name,
    email: manager.email
  };
    });
    return managerMap;
  } catch (error) {
    console.error("Error fetching manager details:", error);
    return {};
  }
}

async function getManager(managerId) {
    if(!managerId)
    {
        return null;
    }
  try {
    const manager = await getManagers([managerId]);
    return manager;
  } catch (error) {
    console.error("Error fetching manager details:", error);
    return null;
  }
}

async function getManagersDetails(managerIds) {
  console.log(managerIds);
  if (!managerIds || managerIds.length === 0) {
    return [];
  }
  
  try {
  
     const managerList = await getManagers(managerIds);
   console.log(managerList);
    return managerList;
  } catch (error) {
    console.error("Error fetching manager details:", error);
    return [];
  }
}


module.exports = { 
 getManager,getManagersDetails,
 getManagerDetailsMap
};

