import { saveEmployee } from "../../../actions";
import { Form } from "../../../form";
import { EmployeeFields } from "../fields";
export default function NewEmployee() {
  return <><h1>Add employee</h1><div className="card"><Form action={saveEmployee.bind(null, null)} submit="Add employee"><EmployeeFields /></Form></div></>;
}
