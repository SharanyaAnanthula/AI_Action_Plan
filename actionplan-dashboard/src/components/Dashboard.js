import React from "react";

const navItems = ["Dashboard", "Action Plans"];

export default function Dashboard() {
  return (
    <aside className="w-64 bg-white shadow-md">
      <div className="flex items-center justify-center p-4 border-b">
        <img
          src="https://darwinbox-data-prod-mum.s3.ap-south-1.amazonaws.com/INSTANCE8_a66aa26dde720d_57/logo/a113849130066ae2593e26aa__tenant-avatar-57_1020447825.png"
          alt="Logo"
          className="h-10"
        />
        <span className="ml-2 font-bold text-[#0183ff] text-lg">darwinbox</span>
      </div>
      <nav className="p-4">
        <ul className="space-y-3">
          {navItems.map((item, idx) => (
            <li
              key={idx}
              className="text-sm font-medium text-gray-700 hover:text-[#0183ff] cursor-pointer"
            >
              {item}
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
